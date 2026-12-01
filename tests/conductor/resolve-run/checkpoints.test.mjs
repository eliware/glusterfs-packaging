import { expect, jest, test } from "@jest/globals";
import createCheckpointMatchers from "../../../src/conductor/resolve-run/checkpoints.mjs";

const setup = (overrides = {}) => ({
  force: false,
  packageCheckpointInputsMatch: jest.fn(() => true),
  isImageCheckpointValid: jest.fn(() => true),
  baseImages: { base: "repo:tag" },
  baseImageDigests: { base: "sha256:base" },
  ...overrides,
});

test("matches package inputs unless a forced rebuild is requested", () => {
  const input = setup();
  const matchers = createCheckpointMatchers(input);
  expect(matchers.packageInputsMatch({}, { id: "lane" })).toBe(true);
  expect(input.packageCheckpointInputsMatch).toHaveBeenCalled();
  expect(createCheckpointMatchers(setup({ force: true })).packageInputsMatch({}, {})).toBe(false);
});

test("passes image base inputs and a fallback candidate to validation", () => {
  const input = setup({ force: true });
  const matchers = createCheckpointMatchers(input);
  const request = {
    checkpoint: {},
    lane: { id: "lane", version: "1" },
    distribution: "debian",
    baseKey: "base",
  };
  expect(matchers.imageInputsMatch(request)).toBe(true);
  expect(input.isImageCheckpointValid).toHaveBeenCalledWith({
    checkpoint: request.checkpoint,
    lane: request.lane,
    distribution: request.distribution,
    baseImage: "repo:tag",
    baseImageDigest: "sha256:base",
    packageCandidate: "lane-1",
    provenanceExists: undefined,
    force: true,
  });
});
