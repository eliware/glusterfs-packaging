import { expect, jest, test } from "@jest/globals";
import validateImageResult from "../../../../src/conductor/final-validation/image/result.mjs";

const input = (overrides = {}) => ({
  lane: { id: "deb" },
  distribution: "debian",
  imageResult: {
    digest: `sha256:${"a".repeat(64)}`,
    container_validation: { run_id: "run-1", checks: {}, distributions: [] },
  },
  catalog: { images: [{ image: { digest: `sha256:${"a".repeat(64)}` } }] },
  checkMetadataDocument: jest.fn(),
  checkValidationRecord: jest.fn(),
  failures: [],
  ...overrides,
});

test("accepts a valid image result recorded in the catalog", () => {
  const values = input();
  validateImageResult(values);
  expect(values.checkMetadataDocument).toHaveBeenCalledWith(
    values.imageResult.container_validation,
    "deb/debian container validation",
    ["run_id", "checks", "distributions"],
  );
  expect(values.checkValidationRecord).toHaveBeenCalledWith(
    values.imageResult.container_validation,
    { coreField: "container_core", label: "deb/debian container" },
  );
  expect(values.failures).toEqual([]);
});

test("reports a missing digest, invalid container record, and catalog entry", () => {
  const values = input({
    imageResult: undefined,
    catalog: { images: [] },
    checkMetadataDocument: () => {
      throw new Error("invalid smoke");
    },
  });
  validateImageResult(values);
  expect(values.failures).toEqual([
    "deb/debian: missing image digest",
    "deb/debian: invalid smoke",
    "deb/debian: missing catalog image record",
  ]);
});

test("rejects a malformed image digest", () => {
  const values = input({ imageResult: { digest: "sha256:short" } });
  validateImageResult(values);
  expect(values.failures).toContain("deb/debian: missing image digest");
});
