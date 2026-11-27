import { test, expect } from "@jest/globals";
import withMetadataVersion from "../../../src/metadata/version/with-version.mjs";
import { METADATA_VERSION } from "../../../src/metadata/version/value.mjs";

test("adds the current metadata version and retains matching versions", () => {
  expect(withMetadataVersion({ name: "catalog" })).toEqual({
    name: "catalog",
    metadata_version: METADATA_VERSION,
  });
  expect(withMetadataVersion({ metadata_version: METADATA_VERSION })).toEqual({
    metadata_version: METADATA_VERSION,
  });
});

test("rejects values that are not metadata records", () => {
  for (const value of [null, "record", []])
    expect(() => withMetadataVersion(value)).toThrow("metadata document must be an object");
});

test("rejects legacy and unsupported metadata versions", () => {
  expect(() => withMetadataVersion({ meta_version: 1 })).toThrow(
    "metadata document uses legacy meta_version",
  );
  expect(() => withMetadataVersion({ metadata_version: "1.0.0" })).toThrow(
    `metadata version 1.0.0 is unsupported; expected ${METADATA_VERSION}`,
  );
});
