import { expect, test } from "@jest/globals";
import validatePackage from "../../../src/conductor/final-validation/package.mjs";

test("collects missing package metadata and validation errors", async () => {
  const failures = [];
  await validatePackage({
    lane: { id: "deb", format: "deb" },
    value: { smoke: {} },
    publishedPackageRoot: () => "/packages",
    fileExists: async () => false,
    checkMetadataDocument: () => {
      throw new Error("invalid smoke");
    },
    failures,
  });
  expect(failures).toEqual([
    "deb: missing published package metadata",
    "deb: missing package provenance link",
    "deb: invalid smoke",
  ]);
});
