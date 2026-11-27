import { test, expect, jest } from "@jest/globals";
import findPublishedPackage from "../../src/conductor/published-package.mjs";

const input = (overrides = {}) => ({
  lane: { id: "debian-stable", format: "deb", channel: "stable", sourceCommit: "abcdef123456" },
  checkpoint: { package: { candidate_id: "c1" } },
  packageInputsMatch: () => true,
  publishedPackageRoot: () => "/repo/package",
  env: () => "/repo",
  exists: async () => true,
  readFile: async () => JSON.stringify({ candidate_id: "c1", source: { commit: "abcdef123456" } }),
  readdir: async () => [],
  log: jest.fn(),
  repoRoot: "/work",
  run: async () => ({}),
  ...overrides,
});

test("finds and verifies a current published package", async () => {
  await expect(findPublishedPackage(input())).resolves.toMatchObject({
    published_root: "/repo/package",
  });
});

test("skips missing or stale checkpoints", async () => {
  await expect(findPublishedPackage(input({ checkpoint: {} }))).resolves.toBeNull();
  await expect(
    findPublishedPackage(input({ packageInputsMatch: () => false })),
  ).resolves.toBeNull();
  await expect(findPublishedPackage(input({ exists: async () => false }))).resolves.toBeNull();
});

test("uses a matching preview candidate and rejects invalid provenance", async () => {
  const readdir = async () => [
    { name: "preview-1", isDirectory: () => true, isSymbolicLink: () => false },
  ];
  const result = await findPublishedPackage(
    input({
      lane: {
        id: "debian-preview",
        format: "deb",
        channel: "preview",
        sourceCommit: "abcdef123456",
      },
      exists: async (file) => file.includes("preview-1"),
      readdir,
    }),
  );
  expect(result?.published_root).toContain("preview-1");
  await expect(
    findPublishedPackage(
      input({
        run: async () => {
          throw new Error("invalid");
        },
      }),
    ),
  ).resolves.toBeNull();
});

test("handles malformed package records and RPM preview search entries", async () => {
  const log = jest.fn();
  const result = await findPublishedPackage(
    input({
      lane: { id: "rpm-preview", format: "rpm", channel: "preview", sourceCommit: "abcdef123456" },
      readFile: async (file) => {
        if (file.includes("rpm-preview") || file.includes("link"))
          return JSON.stringify({ candidate_id: "c1", source: { commit: "abcdef123456" } });
        throw new Error("malformed record");
      },
      exists: async (file) => file.includes("rpm-preview") || file.includes("link"),
      readdir: async () => [
        { name: "file", isDirectory: () => false, isSymbolicLink: () => false },
        { name: "link", isDirectory: () => false, isSymbolicLink: () => true },
      ],
      log,
    }),
  );
  expect(result?.published_root).toContain("link");
  expect(log).toHaveBeenCalledWith(expect.stringContaining("reused package checkpoint"), "link");
});

test("logs a stale preview when no entry matches", async () => {
  const log = jest.fn();
  await expect(
    findPublishedPackage(
      input({
        lane: { id: "preview", format: "deb", channel: "preview", sourceCommit: "abcdef123456" },
        exists: async () => true,
        readFile: async () =>
          JSON.stringify({ candidate_id: "other", source: { commit: "other" } }),
        readdir: async () => [
          { name: "file", isDirectory: () => false, isSymbolicLink: () => false },
          { name: "candidate-folder", isDirectory: () => true, isSymbolicLink: () => false },
        ],
        log,
      }),
    ),
  ).resolves.toBeNull();
  expect(log).toHaveBeenCalledWith(
    expect.stringContaining("package checkpoint stale"),
    expect.any(String),
  );
});

test("treats unreadable provenance records as stale", async () => {
  const log = jest.fn();
  await expect(
    findPublishedPackage(
      input({
        readFile: async () => {
          throw new Error("invalid JSON");
        },
        log,
      }),
    ),
  ).resolves.toBeNull();
  expect(log).toHaveBeenCalledWith(
    expect.stringContaining("package checkpoint stale"),
    expect.any(String),
  );
});
