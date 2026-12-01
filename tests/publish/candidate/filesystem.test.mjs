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
  await files.removeMisplacedDebPreview();
  await files.removeExpiredPreviewGenerations();
  await files.writeGenerationRecord();
  expect(fs.cp).toHaveBeenCalled();
  expect(fs.writeFile).toHaveBeenCalled();
});

test("copies directories", async () => {
  const exists = jest.fn(async () => true);
  fs.lstat.mockResolvedValueOnce({ isDirectory: () => true });
  await create({ exists }).copyOptional("/source/assets", "/target/assets");
  expect(fs.cp).toHaveBeenCalledWith("/source/assets", "/target/assets", { recursive: true });
});
