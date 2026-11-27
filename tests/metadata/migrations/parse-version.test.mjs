import { test, expect } from "@jest/globals";
import parseVersion from "../../../src/metadata/migrations/parse-version.mjs";

test("parses numeric fields and optional prerelease labels", () => {
  expect(parseVersion("15.2.0-rc.1")).toEqual({
    major: 15,
    minor: 2,
    patch: 0,
    prerelease: "rc.1",
  });
  expect(parseVersion("15.2.0")).toEqual({
    major: 15,
    minor: 2,
    patch: 0,
    prerelease: "",
  });
});

test("rejects versions that do not match the package version format", () => {
  for (const value of ["", "15.2", "v15.2.0", "15.2.0+build"]) {
    expect(() => parseVersion(value)).toThrow(`invalid package version: ${value}`);
  }
});
