import { test, expect } from "@jest/globals";
import method from "../../../../src/metadata/version/assert/document.mjs";

test("returns a valid metadata document when required fields are present", () => {
  const value = { metadata_version: "0.1.0", name: "GlusterFS", count: 0 };
  expect(method(value, "catalog", ["name", "count"])).toBe(value);
});

test("accepts documents without additional required fields", () => {
  const value = { metadata_version: "0.1.0" };
  expect(method(value, "manifest")).toBe(value);
});

test.each([null, ""])("rejects a missing or empty required value: %s", (fieldValue) => {
  expect(() =>
    method({ metadata_version: "0.1.0", field: fieldValue }, "catalog", ["field"]),
  ).toThrow("catalog is missing required field: field");
});

test("rejects required fields that do not exist", () => {
  expect(() => method({ metadata_version: "0.1.0" }, "catalog", ["field"])).toThrow(
    "catalog is missing required field: field",
  );
});
