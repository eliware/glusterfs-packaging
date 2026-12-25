import { expect, test } from "@jest/globals";
import packageSmoke2Directory from "../../../src/package/validation/directory.mjs";

const debLane = {
  format: "deb",
  distribution: "debian",
  suite: "bookworm",
  version: "12.3",
};

test("uses the RPM root for published package smoke tests", () => {
  expect(
    packageSmoke2Directory({
      lane: { format: "rpm" },
      packageRoot: "/packages",
      candidateRoot: null,
    }),
  ).toBe("/packages");
});

test("uses the package root for candidate smoke tests", () => {
  expect(
    packageSmoke2Directory({
      lane: { format: "rpm" },
      packageRoot: "/packages",
      candidateRoot: "/candidate",
    }),
  ).toBe("/packages");
});

test("uses the Debian root for published package smoke tests", () => {
  expect(
    packageSmoke2Directory({ lane: debLane, packageRoot: "/packages", candidateRoot: null }),
  ).toBe("/packages");
});

test("uses the candidate repository root for DEB smoke tests", () => {
  expect(
    packageSmoke2Directory({
      lane: debLane,
      packageRoot: "/packages",
      candidateRoot: "/candidate",
    }),
  ).toBe("/packages");
});
