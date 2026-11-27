import { test, expect } from "@jest/globals";
import sourceFingerprint from "../../../src/image/identifiers/source-fingerprint.mjs";

test("creates stable fingerprints from source and base image inputs", () => {
  const input = {
    sourceRef: "v11.2",
    sourceCommit: "source-sha",
    baseDigest: "sha256:base",
    rpmMetadataSha256: "metadata-sha",
  };
  const first = sourceFingerprint(input);
  expect(first).toMatch(/^[a-f0-9]{64}$/);
  expect(sourceFingerprint(input)).toBe(first);
  expect(sourceFingerprint({ ...input, sourceCommit: "new-source-sha" })).not.toBe(first);
});
