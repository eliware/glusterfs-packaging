import { expect, test } from "@jest/globals";
import path from "node:path";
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

test("uses the RPM subdirectory for candidate smoke tests", () => {
  expect(
    packageSmoke2Directory({
      lane: { format: "rpm" },
      packageRoot: "/packages",
      candidateRoot: "/candidate",
    }),
  ).toBe(path.join("/packages", "rpm"));
});

test("uses the Debian root for published package smoke tests", () => {
  expect(
    packageSmoke2Directory({ lane: debLane, packageRoot: "/packages", candidateRoot: null }),
  ).toBe("/packages");
});

test("resolves candidate packages by distribution, suite, architecture, and version", () => {
  expect(
    packageSmoke2Directory({
      lane: debLane,
      packageRoot: "/packages",
      candidateRoot: "/candidate",
    }),
  ).toBe(path.join("/packages", "deb", "debian", "bookworm", "amd64", "12.3"));
});
