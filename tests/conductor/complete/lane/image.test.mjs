import { test, expect, jest } from "@jest/globals";
import completeLaneImage from "../../../../src/conductor/complete/lane/image.mjs";

const setup = (overrides = {}) => ({
  lane: { id: "lane1", sourceCommit: "abc" },
  distribution: "debian",
  imageResultFile: "/work/result.json",
  packageProvenanceUrl: "package-prov",
  publishedCandidate: "p1",
  skipPublication: false,
  readFile: async () =>
    JSON.stringify({
      image: "repo:tag",
      digest: "sha256:a",
      container_validation: { status: "passed" },
      base_image: "base",
      base_image_digest: "sha256:base",
    }),
  assertValidationRecord: jest.fn(),
  markPublicationVerified: (value) => ({ ...value, verified: true }),
  writeImageProvenance: jest.fn(async () => "image-prov"),
  recordImage: jest.fn(async () => {}),
  baseKey: "base",
  ...overrides,
});

test("validates and publishes a completed image", async () => {
  const input = setup();
  const result = await completeLaneImage(input);
  expect(result).toMatchObject({
    imageResult: { provenance: "image-prov", container_validation: { verified: true } },
    imageCheckpoint: { status: "published", base_image: "base" },
  });
  expect(input.assertValidationRecord).toHaveBeenCalled();
  expect(input.recordImage).toHaveBeenCalledWith(
    expect.any(Object),
    "debian",
    "image-prov",
    "base",
    "package-prov",
  );
});

test("skips publication when configured", async () => {
  const input = setup({ skipPublication: true });
  const result = await completeLaneImage(input);
  expect(result.imageResult.provenance).toBe("");
  expect(input.writeImageProvenance).not.toHaveBeenCalled();
  expect(input.recordImage).not.toHaveBeenCalled();
});

test("rejects image results without container validation", async () => {
  await expect(
    completeLaneImage(setup({ readFile: async () => JSON.stringify({ image: "repo:tag" }) })),
  ).rejects.toThrow("no container validation");
});
