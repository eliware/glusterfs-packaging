import { afterEach, beforeEach, test, expect, jest } from "@jest/globals";

const fs = { readFile: jest.fn(async () => '{"version":1}'), writeFile: jest.fn() };
const atomicWrite = jest.fn(async () => {});
const parseJson = jest.fn((value) => JSON.parse(value));
const stringifyJson = jest.fn((value) => JSON.stringify(value));
const assertMetadataDocument = jest.fn((value) => value);
const migrateMetadata = jest.fn(async (document) => ({ document, changed: false }));
jest.unstable_mockModule("node:fs/promises", () => fs);
jest.unstable_mockModule("../../../src/lib/atomic-write.mjs", () => ({
  default: (() => ({ atomicWrite }))()["atomicWrite"],
}));
jest.unstable_mockModule("../../../src/serialization/parse-json.mjs", () => ({
  default: (() => ({ parseJson, stringifyJson }))()["parseJson"],
}));
jest.unstable_mockModule("../../../src/serialization/stringify-json.mjs", () => ({
  default: (() => ({ parseJson, stringifyJson }))()["stringifyJson"],
}));
jest.unstable_mockModule("../../../src/metadata/version/assert/document.mjs", () => ({
  default: assertMetadataDocument,
}));
jest.unstable_mockModule("../../../src/metadata/migrations/migrate.mjs", () => ({
  default: migrateMetadata,
}));
const { default: readMetadata } = await import("../../../src/metadata/io/read.mjs");

beforeEach(() => {
  fs.readFile.mockReset().mockResolvedValue('{"version":1}');
  atomicWrite.mockReset().mockResolvedValue(undefined);
  parseJson.mockReset().mockImplementation((value) => JSON.parse(value));
  stringifyJson.mockReset().mockImplementation((value) => JSON.stringify(value));
  assertMetadataDocument.mockReset().mockImplementation((value) => value);
  migrateMetadata
    .mockReset()
    .mockImplementation(async (document) => ({ document, changed: false }));
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("reads, migrates, and validates a metadata document", async () => {
  const document = { metadata_version: "15.2.0", packages: [] };
  fs.readFile.mockResolvedValueOnce(JSON.stringify(document));
  migrateMetadata.mockResolvedValueOnce({ document, changed: false });
  await expect(readMetadata("/catalog.json")).resolves.toEqual(document);
  expect(parseJson).toHaveBeenCalledWith(JSON.stringify(document), "/catalog.json");
  expect(migrateMetadata).toHaveBeenCalledWith(document, "/catalog.json");
  expect(assertMetadataDocument).toHaveBeenCalledWith(document, "/catalog.json", []);
  expect(atomicWrite).not.toHaveBeenCalled();
});

test("preserves historical Actions fields when workflow data is absent or null", async () => {
  const workflowFields = [
    {
      workflow: "deb-package-build.yml",
      workflow_run_id: 32103942055,
      workflow_url: "https://github.com/eliware/glusterfs-packaging/actions/runs/32103942055",
    },
    { workflow_run_id: null, workflow_url: null },
  ];
  for (const fields of workflowFields) {
    const document = {
      metadata_version: "0.1.0",
      schema: 1,
      record: { kind: "package", run_id: "historical-run", ...fields },
      files: [],
      checksums_sha256: "e49ae5dfaabe9ac3e1c8f7ed6fd401ef42bfbf39a225a044df13a6f186aed091",
    };
    fs.readFile.mockResolvedValueOnce(JSON.stringify(document));
    migrateMetadata.mockResolvedValueOnce({ document, changed: false });
    await expect(
      readMetadata("/historical/provenance.json", {
        required: ["schema", "record", "files", "checksums_sha256"],
      }),
    ).resolves.toEqual(document);
  }
  expect(atomicWrite).not.toHaveBeenCalled();
});

test("writes a document when migration changes its contents", async () => {
  const document = { metadata_version: "15.2.0", packages: [] };
  const migrated = { ...document, migrated: true };
  fs.readFile.mockResolvedValueOnce(JSON.stringify(document));
  migrateMetadata.mockResolvedValueOnce({ document: migrated, changed: true });
  stringifyJson.mockReturnValueOnce('{"migrated":true}');
  await expect(
    readMetadata("/catalog.json", { label: "release catalog", required: ["packages"] }),
  ).resolves.toEqual(migrated);
  expect(assertMetadataDocument).toHaveBeenCalledWith(migrated, "release catalog", ["packages"]);
  expect(atomicWrite).toHaveBeenCalledWith("/catalog.json", '{"migrated":true}');
});

test("returns null for a missing optional document", async () => {
  fs.readFile.mockRejectedValueOnce(Object.assign(new Error("missing"), { code: "ENOENT" }));
  await expect(readMetadata("/optional.json", { allowMissing: true })).resolves.toBeNull();
});

test("rethrows missing and invalid metadata errors when they are required", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  fs.readFile.mockRejectedValueOnce(missing);
  await expect(readMetadata("/required.json")).rejects.toBe(missing);

  const invalid = new Error("invalid JSON");
  parseJson.mockImplementationOnce(() => {
    throw invalid;
  });
  await expect(readMetadata("/invalid.json", { allowMissing: true })).rejects.toBe(invalid);
});

test("returns null only for missing optional files after parsing errors", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  fs.readFile.mockRejectedValueOnce(missing);
  await expect(
    readMetadata("/optional.json", { label: "optional", allowMissing: true }),
  ).resolves.toBeNull();
});
