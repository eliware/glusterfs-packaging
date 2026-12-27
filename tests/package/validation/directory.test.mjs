import { expect, test } from "@jest/globals";
import packageSmoke2Directory from "../../../src/package/validation/directory.mjs";

test("returns the package root regardless of other package properties", () => {
  expect(
    packageSmoke2Directory({
      lane: { format: "deb", distribution: "debian" },
      packageRoot: "/packages",
      candidateRoot: "/candidate",
    }),
  ).toBe("/packages");
});
