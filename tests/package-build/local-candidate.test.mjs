import { expect, test } from "@jest/globals";
import path from "node:path";
import localCandidatePackageDir from "../../src/package-build/local-candidate.mjs";

test("selects package output paths for both supported formats", () => {
  expect(
    localCandidatePackageDir({
      format: "rpm",
      candidateDir: "/candidate",
      distribution: "epel10",
      suite: "",
      version: "11.2",
    }),
  ).toBe(path.join("/candidate", "rpm"));
  expect(
    localCandidatePackageDir({
      format: "deb",
      candidateDir: "/candidate",
      distribution: "debian",
      suite: "bookworm",
      version: "11.2",
    }),
  ).toBe(path.join("/candidate", "deb", "debian", "bookworm", "amd64", "11.2"));
  expect(() => localCandidatePackageDir({ format: "other" })).toThrow(
    "unsupported package format: other",
  );
});
