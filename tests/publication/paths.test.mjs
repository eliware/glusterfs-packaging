import { test, expect } from "@jest/globals";
import { publicationFile, publicationRelativePath } from "../../src/publication/paths.mjs";
import path from "node:path";

test.each([
  ["/metadata/runs/run/image/provenance.json", "metadata/runs/run/image/provenance.json"],
  [
    "https://glusterfs.eliware.org/metadata/runs/run/image/provenance.json",
    "metadata/runs/run/image/provenance.json",
  ],
])("normalizes publication reference %s", (reference, expected) => {
  expect(publicationRelativePath(reference)).toBe(expected);
});

test("resolves a normalized publication file beneath the repository root", () => {
  expect(
    publicationFile("/mnt/pvc/gluster-repository-http", "/metadata/runs/run/provenance.json"),
  ).toBe(path.normalize("/mnt/pvc/gluster-repository-http/metadata/runs/run/provenance.json"));
});

test("rejects path traversal", () => {
  expect(() => publicationRelativePath("/metadata/../secret")).toThrow("invalid publication path");
});

test("rejects missing and empty publication references", () => {
  expect(() => publicationRelativePath()).toThrow("publication path is required");
  expect(() => publicationRelativePath("/")).toThrow("invalid publication path");
});
