import { test, expect, jest } from "@jest/globals";
import writeCatalog from "../../../src/write/catalog/run.mjs";

const setup = () => {
  const args = new Map([
    ["output", "catalog.json"],
    ["source-commit", "a".repeat(40)],
    ["candidate", "candidate-1"],
    ["version", "15.2.0"],
    ["built", "2026-11-27"],
    ["package-only", "1"],
    ["package-provenance", "/package.json"],
    ["distribution", "epel10"],
    ["package-format", "rpm"],
  ]);
  const captured = {};
  const readdir = jest.fn(async () => []);
  const dependencies = {
    parseCatalogArguments: () => ({ args, required: (key) => args.get(key) }),
    buildCatalogLists: jest.fn(async ({ readJson }) => {
      await readJson("/catalog.json");
      return {
        stable: null,
        previews: [],
        packages: [],
        images: [],
      };
    }),
    writeCatalogRecord: jest.fn(async (value) => (captured.record = value)),
    writeCatalogDocument: jest.fn(async (value) => (captured.document = value)),
    readMetadata: jest.fn(async () => null),
    readdir,
    writeMetadata: jest.fn(async (...values) => captured.metadata?.push(values)),
    assertValidationRecord: jest.fn(),
    readFile: jest.fn(async () => JSON.stringify({ checks: {} })),
    mkdir: jest.fn(async () => {}),
  };
  return { args, captured, dependencies, readdir };
};

test("writes a rootless package catalog and package record", async () => {
  const { args, captured, dependencies } = setup();
  args.delete("suite");
  await writeCatalog([], dependencies);
  expect(captured.record).toMatchObject({
    packageOnly: true,
    packageFormat: "rpm",
    suite: undefined,
  });
  expect(captured.record.record.package).toMatchObject({
    version: "15.2.0",
    repositories: expect.any(Object),
    provenance: { url: "/package.json" },
  });
  expect(captured.document.output).toBe("catalog.json");
  expect(dependencies.writeMetadata).not.toHaveBeenCalled();
  expect(args.get("candidate")).toBe("candidate-1");
});

test("writes a rooted RPM catalog with validation and provenance metadata", async () => {
  const { args, captured, dependencies, readdir } = setup();
  args.delete("package-only");
  args.set("publish-root", "/publish");
  args.set("validation-file", "proof");
  await writeCatalog([], dependencies);
  expect(captured.record.record).not.toHaveProperty("image");
  expect(dependencies.writeMetadata).toHaveBeenCalledTimes(1);
  expect(dependencies.buildCatalogLists).toHaveBeenCalledWith(expect.objectContaining({ readdir }));
});

test("rejects missing arguments after resolving default module dependencies", async () => {
  await expect(writeCatalog()).rejects.toThrow();
});

test("requires package provenance", async () => {
  const packageCase = setup();
  packageCase.args.delete("package-provenance");
  await expect(writeCatalog([], packageCase.dependencies)).rejects.toThrow(
    "requires package provenance",
  );
});
