import { test, expect } from "@jest/globals";
import collectPlatformPackages from "../../../../src/release/report/platform-data/packages.mjs";

test("collects RPM rows for each supported RPM platform", () => {
  const result = collectPlatformPackages({
    build: { package_format: "rpm", validation: { checks: { build: { status: "passed" } } } },
  });
  expect(result.rows.map(({ platformId }) => platformId)).toEqual([
    "centos-stream",
    "rocky",
    "alma",
    "oracle",
  ]);
  expect(result).toMatchObject({ passed: 1, total: 1 });
});

test("collects one DEB row and uses package validation when present", () => {
  const result = collectPlatformPackages({
    build: { package_format: "deb", distribution: "debian", validation: { checks: { build: {} } } },
    package: { validation: { checks: { sign: { status: "passed" } } } },
  });
  expect(result.rows.map(({ platformId }) => platformId)).toEqual(["debian"]);
  expect(result).toMatchObject({ passed: 1, total: 1 });
});
