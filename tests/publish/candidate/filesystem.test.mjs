import { jest, test, expect } from "@jest/globals";
const fs = {
  cp: jest.fn(),
  lstat: jest.fn(async () => ({ isDirectory: () => false })),
  mkdir: jest.fn(),
  readFile: jest.fn(async () =>
    JSON.stringify({ mode: "preview", candidate: "epel10-rolling-2020.01.01-abcdef" }),
  ),
  readdir: jest.fn(async (_path, options) => (options?.withFileTypes ? [] : [])),
  rm: jest.fn(),
  writeFile: jest.fn(),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: createCandidateFilesystem } =
  await import("../../../src/publish/candidate/filesystem.mjs");

const create = (overrides = {}) =>
  createCandidateFilesystem({
    candidate: "epel10-rolling-2020.01.01-abcdef",
    generation: "generation-1",
    generationRoot: "/publish/.generations/generation-1",
    mode: "preview",
    packageFormat: "deb",
    provenanceRoot: "/provenance",
    publishRoot: "/publish",
    releaseTarget: (relative) => `/publish/${relative}`,
    version: "1.2",
    exists: jest.fn(async () => true),
    ...overrides,
  });

test("candidate file operations copy releases, provenance, and generation records", async () => {
  const files = create();
  await expect(files.copyRelease("/candidate", "stable")).resolves.toBe(
    "/publish/.generations/generation-1/stable",
  );
  await files.copyOptional("/validation.json", "/target/validation.json");
  await files.copyOptional("", "/target/absent");
  await files.copyProvenance("/target");
  await create({ provenanceRoot: "" }).copyProvenance("/target");
  await files.writeGenerationRecord();
  expect(fs.cp).toHaveBeenCalled();
  expect(fs.writeFile).toHaveBeenCalled();
});

test("candidate file operations remove misplaced and expired preview records", async () => {
  const files = create();
  fs.readdir.mockResolvedValueOnce(["metadata.json"]);
  await files.removeMisplacedDebPreview();
  await create({ mode: "stable" }).removeMisplacedDebPreview();
  fs.readdir.mockRejectedValueOnce(Object.assign(new Error("missing"), { code: "ENOENT" }));
  await files.removeMisplacedDebPreview();
  fs.readdir.mockRejectedValueOnce(Object.assign(new Error("denied"), { code: "EACCES" }));
  await expect(files.removeMisplacedDebPreview()).rejects.toThrow("denied");
  await create({ mode: "stable" }).removeExpiredPreviewGenerations();
  const entries = Array.from({ length: 31 }, (_, index) => ({
    name: `epel10-rolling-2020.01.${String(index + 1).padStart(2, "0")}-abcdef`,
    isDirectory: () => true,
    isSymbolicLink: () => false,
  }));
  fs.readdir.mockResolvedValueOnce(entries).mockResolvedValueOnce(["generation-1"]);
  await files.removeExpiredPreviewGenerations();
  expect(fs.rm).toHaveBeenCalled();
});

test("copies directories and protects unexpected misplaced preview files", async () => {
  const files = create();
  const exists = jest.fn(async () => true);
  fs.lstat.mockResolvedValueOnce({ isDirectory: () => true });
  await create({ exists }).copyOptional("/source/assets", "/target/assets");
  expect(fs.cp).toHaveBeenCalledWith("/source/assets", "/target/assets", { recursive: true });
  fs.readdir.mockResolvedValueOnce([]);
  await files.removeMisplacedDebPreview();
  fs.readdir.mockResolvedValueOnce(["unexpected.rpm"]);
  await expect(files.removeMisplacedDebPreview()).rejects.toThrow("unexpected files");
});

test("removes expired generation records and ignores incomplete metadata", async () => {
  const files = create();
  const expired = Array.from({ length: 31 }, (_, index) => ({
    name: `epel10-rolling-2020.02.${String(index + 1).padStart(2, "0")}-abcdef`,
    isDirectory: () => index % 2 === 0,
    isSymbolicLink: () => index % 2 !== 0,
  }));
  fs.readdir.mockResolvedValueOnce(expired).mockResolvedValueOnce(["valid", "invalid"]);
  fs.readFile
    .mockResolvedValueOnce(JSON.stringify({ mode: "preview", candidate: expired[0].name }))
    .mockRejectedValueOnce(new Error("incomplete"));
  await files.removeExpiredPreviewGenerations();
  expect(fs.rm).toHaveBeenCalledWith(`/publish/.generations/valid`, {
    recursive: true,
    force: true,
  });
  await expect(
    create({ mode: "stable" }).removeExpiredPreviewGenerations(),
  ).resolves.toBeUndefined();
});

test("keeps a generation whose record does not match the expired candidate", async () => {
  const files = create();
  const expired = Array.from({ length: 31 }, (_, index) => ({
    name: `epel10-rolling-2020.03.${String(index + 1).padStart(2, "0")}-abcdef`,
    isDirectory: () => true,
    isSymbolicLink: () => false,
  }));
  fs.readdir.mockReset();
  fs.readdir.mockResolvedValueOnce(expired).mockResolvedValueOnce(["unrelated"]);
  fs.readFile.mockReset();
  fs.readFile.mockResolvedValue(JSON.stringify({ mode: "stable", candidate: expired[0].name }));
  await files.removeExpiredPreviewGenerations();
  expect(fs.rm).not.toHaveBeenCalledWith("/publish/.generations/unrelated", {
    recursive: true,
    force: true,
  });
});
