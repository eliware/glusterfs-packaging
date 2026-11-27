import { test, expect } from "@jest/globals";
import assertMetadataVersion from "../../../../src/metadata/version/assert/version.mjs";
import { METADATA_VERSION } from "../../../../src/metadata/version/value.mjs";

test("returns metadata records with the current version", () => {
  const document = { metadata_version: METADATA_VERSION, value: 7 };
  expect(assertMetadataVersion(document, "catalog")).toBe(document);
});

test("rejects values that are not metadata records", () => {
  for (const value of [null, "record", []])
    expect(() => assertMetadataVersion(value, "catalog")).toThrow(
      "catalog metadata document must be an object",
    );
});

test("rejects legacy and unsupported metadata versions", () => {
  expect(() => assertMetadataVersion({ meta_version: 1 }, "catalog")).toThrow(
    "catalog uses legacy meta_version",
  );
  expect(() => assertMetadataVersion({}, "catalog")).toThrow(
    `catalog metadata version undefined is unsupported; expected ${METADATA_VERSION}`,
  );
});
