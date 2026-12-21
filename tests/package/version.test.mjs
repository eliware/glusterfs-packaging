import { expect, test } from "@jest/globals";
import packageVersion from "../../src/package/version.mjs";

test("reads the version from package metadata by default", () => {
  expect(packageVersion()).toMatch(/^\d+\.\d+\.\d+$/);
});

test("returns a valid version from supplied package metadata", () => {
  expect(packageVersion('{"version":"1.2.3"}')).toBe("1.2.3");
});

test.each(['{"version":1}', '{"version":""}', '{"version":"   "}', "{}"])(
  "rejects invalid package versions from %s",
  (contents) => {
    expect(() => packageVersion(contents)).toThrow("package.json is missing a valid version");
  },
);
