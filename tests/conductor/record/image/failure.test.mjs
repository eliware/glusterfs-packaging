import { test, expect, jest } from "@jest/globals";
import recordImageFailure from "../../../../src/conductor/record/image/failure.mjs";

const setup = (overrides = {}) => ({
  skipPublication: false,
  lane: { id: "lane1", sourceCommit: "abc" },
  imageResult: {
    reason: Object.assign(new Error("build failed"), { distribution: "oracle", base_key: "base" }),
  },
  imageJob: { distribution: "centos" },
  checkpoint: { images: {} },
  imageFailures: [],
  publishedCandidate: "candidate-1",
  baseImages: { base: "base:tag" },
  baseImageDigests: { base: "sha256:base" },
  writeImageFailureProvenance: jest.fn(async () => "failure-prov"),
  saveStageCheckpoint: jest.fn(async () => {}),
  log: jest.fn(),
  ...overrides,
});

test("records failure provenance and its checkpoint", async () => {
  const input = setup();
  const result = await recordImageFailure(input);
  expect(result.imageFailures[0]).toMatchObject({
    distribution: "oracle",
    provenance: "failure-prov",
  });
  expect(result.checkpoint.images.oracle).toMatchObject({
    status: "failed",
    base_image: "base:tag",
  });
  expect(input.saveStageCheckpoint).toHaveBeenCalledTimes(1);
});

test("preserves uncertain image publication data for recovery", async () => {
  const pendingPublication = {
    destination: "ghcr.io/eliware/gluster-debian:27.0.0",
    digest: `sha256:${"a".repeat(64)}`,
  };
  const input = setup({
    imageResult: {
      reason: Object.assign(new Error("registry timeout"), { pendingPublication }),
    },
  });
  const result = await recordImageFailure(input);
  expect(result.checkpoint.images.centos.pending_publication).toEqual(pendingPublication);
});

test("handles missing provenance, disabled publication, and unknown distributions", async () => {
  const failedProvenance = setup({
    skipPublication: true,
    imageResult: { reason: "failed" },
    imageJob: undefined,
    writeImageFailureProvenance: async () => {
      throw new Error("disk full");
    },
  });
  const result = await recordImageFailure(failedProvenance);
  expect(result.imageFailures[0]).toMatchObject({ distribution: "unknown", provenance: "" });
  expect(failedProvenance.saveStageCheckpoint).not.toHaveBeenCalled();
  expect(failedProvenance.log).toHaveBeenCalledWith(
    "lane1: failure provenance failed",
    "disk full",
  );
});
