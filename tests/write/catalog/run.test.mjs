import { test, expect, jest } from "@jest/globals";
import writeCatalog from "../../../src/write/catalog/run.mjs";

const setup = () => {
  const args = new Map([
    ["output", "catalog.json"],
    ["candidate", "candidate-1"],
    ["version", "15.2.0"],
    ["built", "2026-11-27"],
    ["package-only", "1"],
    ["package-provenance", "/package.json"],
    ["distribution", "debian"],
    ["suite", "bookworm"],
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
    packageFormat: "deb",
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

test("writes a rooted image catalog with validation and provenance metadata", async () => {
  const { args, captured, dependencies, readdir } = setup();
  args.delete("package-only");
  args.set("publish-root", "/publish");
  args.set("image", "ghcr.io/example/gluster:15.2.0");
  args.set("digest", "sha256:image");
  args.set("package-candidate", "package-1");
  args.set("base-image", "debian:12");
  args.set("base-image-digest", "sha256:base");
  args.set("provenance", "/image.json");
  args.set("validation-file", "validation.json");
  args.set("container-validation-file", "container.json");
  args.set("image-aliases", "latest,stable");
  await writeCatalog([], dependencies);
  expect(captured.record.record.image).toMatchObject({
    repository: "ghcr.io/example/gluster",
    exact_tag: "15.2.0",
    aliases: ["latest", "stable"],
    base: { digest: "sha256:base", short: "base" },
  });
  expect(dependencies.writeMetadata).toHaveBeenCalledTimes(1);
  expect(dependencies.buildCatalogLists).toHaveBeenCalledWith(expect.objectContaining({ readdir }));
});

test("rejects missing arguments after resolving default module dependencies", async () => {
  await expect(writeCatalog()).rejects.toThrow();
});

test("requires immutable image metadata and package provenance", async () => {
  const image = setup();
  image.args.delete("package-only");
  await expect(writeCatalog([], image.dependencies)).rejects.toThrow("immutable digest");
  const packageCase = setup();
  packageCase.args.delete("package-provenance");
  await expect(writeCatalog([], packageCase.dependencies)).rejects.toThrow(
    "requires package provenance",
  );
});
