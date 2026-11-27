import { test, expect } from "@jest/globals";
import method from "../../../src/image/identifiers/short-digest.mjs";

test("returns the first eight characters after the sha256 prefix", () => {
  expect(method("sha256:123456789abcdef")).toBe("12345678");
});

test("handles unprefixed values and missing values", () => {
  expect(method("abcdefghi")).toBe("abcdefgh");
  expect(method("")).toBe("unknown");
  expect(method(null)).toBe("unknown");
});
