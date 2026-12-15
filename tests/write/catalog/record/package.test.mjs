import { expect, test } from "@jest/globals";
import createPackageRecord from "../../../../src/write/catalog/record/package.mjs";

test("builds a package record with repository links and provenance", () => {
  const input = {
    args: new Map([["suite", "bookworm"]]),
    required: () => "19.0.0",
    packageFormat: "deb",
    distribution: "debian",
    repositoryLinks: { repositories: ["/repo"] },
    packageProvenanceUrl: "/provenance",
  };
  expect(createPackageRecord(input)).toEqual({
    format: "deb",
    distribution: "debian",
    suite: "bookworm",
    version: "19.0.0",
    repositories: ["/repo"],
    provenance: { url: "/provenance" },
  });
  expect(() => createPackageRecord({ ...input, packageProvenanceUrl: "" })).toThrow(
    "requires package provenance",
  );
});
