import { test, expect } from "@jest/globals";
import compareVersions from "../../../src/metadata/migrations/compare-versions.mjs";

test("compares numeric version components", () => {
  expect(compareVersions("2.0.0", "1.9.9")).toBeGreaterThan(0);
  expect(compareVersions("1.3.0", "1.2.9")).toBeGreaterThan(0);
  expect(compareVersions("1.2.4", "1.2.3")).toBeGreaterThan(0);
  expect(compareVersions("1.2.3", "1.2.3")).toBe(0);
});

test("orders release versions after prereleases and sorts prerelease labels", () => {
  expect(compareVersions("1.2.3", "1.2.3-rc.1")).toBeGreaterThan(0);
  expect(compareVersions("1.2.3-alpha", "1.2.3")).toBeLessThan(0);
  expect(compareVersions("1.2.3-alpha", "1.2.3-beta")).toBeLessThan(0);
});
