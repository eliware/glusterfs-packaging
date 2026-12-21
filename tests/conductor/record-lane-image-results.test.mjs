import { test, expect, jest } from "@jest/globals";
import recordLaneImageResults from "../../src/conductor/record-lane-image-results.mjs";

jest.useFakeTimers();
jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
const setup = (overrides = {}) => ({
  lane: { id: "lane1", sourceCommit: "abc", version: "1" },
  imageResults: [],
  imageJobs: [],
  checkpoint: {},
  images: [],
  imageFailures: [],
  publishedCandidate: "p1",
  baseImages: {},
  baseImageDigests: {},
  writeImageFailureProvenance: jest.fn(async () => "failure-prov"),
  saveStageCheckpoint: jest.fn(async () => {}),
  log: jest.fn(),
  notifyConductor: jest.fn(async () => {}),
  ...overrides,
});

test("records successful image checkpoints and notifications", async () => {
  const output = await recordLaneImageResults(
    setup({
      imageResults: [
        {
          status: "fulfilled",
          value: {
            distribution: "debian",
            imageResult: { image: "repo:tag", digest: "sha256:1234567890123456789" },
            imageCheckpoint: { status: "published" },
          },
        },
      ],
    }),
  );
  expect(output.checkpoint.images.debian.status).toBe("published");
  expect(output.images).toHaveLength(1);
});

test("records failed image checkpoints with provenance", async () => {
  const error = Object.assign(new Error("build failed"), {
    distribution: "oracle",
    base_key: "base",
  });
  const input = setup({
    imageResults: [{ status: "rejected", reason: error }],
    imageJobs: [{ distribution: "centos" }],
    baseImages: { base: "base:tag" },
    baseImageDigests: { base: "sha256:base" },
  });
  const output = await recordLaneImageResults(input);
  expect(output.imageFailures[0]).toMatchObject({
    distribution: "oracle",
    provenance: "failure-prov",
  });
  expect(output.checkpoint.images.oracle).toMatchObject({
    status: "failed",
    base_image: "base:tag",
  });
});

test("does not persist failed image checkpoints when publication is disabled", async () => {
  const input = setup({
    skipPublication: true,
    imageResults: [{ status: "rejected", reason: new Error("failed") }],
  });
  await recordLaneImageResults(input);
  expect(input.imageFailures).toHaveLength(1);
  expect(input.saveStageCheckpoint).not.toHaveBeenCalled();
});

test("records image failures even when failure provenance cannot be written", async () => {
  const input = setup({
    imageResults: [{ status: "rejected", reason: null }],
    writeImageFailureProvenance: async () => {
      throw new Error("disk full");
    },
  });
  const result = await recordLaneImageResults(input);
  expect(result.imageFailures[0]).toMatchObject({ status: "failed", provenance: "" });
  expect(input.saveStageCheckpoint).toHaveBeenCalled();
  expect(input.log).toHaveBeenCalledWith("lane1: failure provenance failed", "disk full");
});

test("falls back to job distribution and unknown values", async () => {
  const input = setup({
    imageResults: [{ status: "rejected", reason: new Error("failed") }],
    imageJobs: [{ distribution: "debian" }],
  });
  await recordLaneImageResults(input);
  expect(input.imageFailures[0].distribution).toBe("debian");
  const unknown = setup({ imageResults: [{ status: "rejected", reason: "failed" }] });
  await recordLaneImageResults(unknown);
  expect(unknown.imageFailures[0].distribution).toBe("unknown");
});
