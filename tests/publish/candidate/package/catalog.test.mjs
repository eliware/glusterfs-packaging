import { jest, test, expect } from "@jest/globals";
const fs = { cp: jest.fn(), rename: jest.fn() };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: publishPackageCatalog } =
  await import("../../../../src/publish/candidate/package/catalog.mjs");

test("package catalog writes the package-only record and indexes", async () => {
  const calls = [];
  const runInteractive = jest.fn(async (_command, args) => calls.push(args));
  const values = { PACKAGE_SUITE: "bookworm" };
  const env = (key, fallback) => values[key] ?? fallback;
  const input = {
    candidate: "candidate-1",
    generation: "generation-1",
    mode: "preview",
    packageFormat: "deb",
    provenanceUrl: "https://example.test/provenance",
    publishRoot: "/publish",
    repoRoot: "/repo",
    runInteractive,
    validationFile: "validation.json",
    version: "1.2",
    env,
  };
  await publishPackageCatalog(input);
  expect(calls[0]).toEqual(expect.arrayContaining(["--package-only", "1", "--suite", "bookworm"]));
  expect(fs.cp).not.toHaveBeenCalled();
  expect(fs.rename).toHaveBeenCalledTimes(1);
  await publishPackageCatalog({ ...input, packageFormat: "rpm" });
  expect(fs.rename).toHaveBeenCalledTimes(3);
  delete values.PACKAGE_SUITE;
  await publishPackageCatalog({ ...input, mode: "stable", provenanceUrl: "" });
  expect(calls[0]).toContain("--provenance");
  expect(calls.at(-3)).not.toContain("--suite");
  expect(calls.at(-3)).not.toContain("--provenance");
});
