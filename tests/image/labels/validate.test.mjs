import { test, expect } from "@jest/globals";
import expectedImageLabels from "../../../src/image/labels/expected.mjs";
import validateImageLabels from "../../../src/image/labels/validate.mjs";

const expected = expectedImageLabels({
  packageFormat: "rpm",
  version: "11.2",
  baseImageReference: "quay.io/example:10@sha256:base",
  baseImageDigest: "sha256:base",
  distribution: "centos-stream",
  packagingCommit: "packaging",
  sourceRef: "v11.2",
  sourceCommit: "source",
  packageCandidate: "epel10-stable-11.2",
  packageProvenance: "https://example.test/provenance.json",
  repositoryUrl: "https://example.test/el10/x86_64/stable/",
  repositoryMetadataSha256: "metadata-sha256",
});

test("rejects missing and mismatched image labels", () => {
  expect(() => validateImageLabels({}, expected)).toThrow("missing=");
  expect(() =>
    validateImageLabels({ ...expected, "org.opencontainers.image.version": "wrong" }, expected),
  ).toThrow("mismatched=org.opencontainers.image.version");
});

test("returns labels that match the expected values", () => {
  expect(validateImageLabels(expected, expected)).toBe(expected);
});
