import { jest, test, expect } from "@jest/globals";
const fs = { cp: jest.fn(), rename: jest.fn() };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: publishFullCandidateCatalog } =
  await import("../../../src/publish/candidate/full-catalog.mjs");

test("full candidate catalog publishes image and package metadata", async () => {
  const calls = [];
  const runInteractive = jest.fn(async (_command, args) => calls.push(args));
  const env = (_key, fallback) => fallback;
  const input = {
    candidate: "candidate-1",
    containerValidationFile: "container.json",
    digest: "sha256:image",
    generation: "generation-1",
    image: "ghcr.io/example/image:tag",
    mode: "preview",
    provenanceUrl: "https://example.test/provenance",
    publishRoot: "/publish",
    repoRoot: "/repo",
    removeMisplacedDebPreview: jest.fn(),
    runInteractive,
    validationFile: "validation.json",
    version: "1.2",
    env,
  };
  await publishFullCandidateCatalog(input);
  expect(calls[0]).toContain("--provenance");
  expect(fs.rename).toHaveBeenCalledTimes(2);
  expect(input.removeMisplacedDebPreview).toHaveBeenCalledTimes(1);
  await publishFullCandidateCatalog({ ...input, mode: "stable", provenanceUrl: "" });
  expect(calls[3]).not.toContain("--provenance");
});
