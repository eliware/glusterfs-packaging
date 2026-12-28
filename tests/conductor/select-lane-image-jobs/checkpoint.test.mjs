import { expect, test, jest } from "@jest/globals";
import reuseImageCheckpoint from "../../../src/conductor/select-lane-image-jobs/checkpoint.mjs";

const lane = { id: "lane1", version: "1", sourceCommit: "a".repeat(40) };

test("rejects an incomplete direct build checkpoint before reuse", async () => {
  const imageInputsMatch = jest.fn(() => true);
  const result = await reuseImageCheckpoint({
    imageCheckpoint: { result: { build: { provider: "buildkit" } } },
    checkpoint: {},
    lane,
    runId: "1234567890123",
    packagingCommit: "b".repeat(40),
    distribution: "debian",
    baseKey: "debian",
    expectedImage: "ghcr.io/eliware/gluster-debian:1",
    imageInputsMatch,
    env: (_name, fallback) => fallback,
    exists: async () => false,
    run: jest.fn(),
    readFile: jest.fn(),
    repoRoot: "/repo",
  });
  expect(result).toBe(false);
  expect(imageInputsMatch).not.toHaveBeenCalled();
});

test("rejects a checkpoint with an unsupported build provider", async () => {
  const imageInputsMatch = jest.fn(() => true);
  const result = await reuseImageCheckpoint({
    imageCheckpoint: { result: { build: { provider: "unknown" } } },
    checkpoint: {},
    lane,
    runId: "1234567890123",
    packagingCommit: "b".repeat(40),
    distribution: "debian",
    baseKey: "debian",
    expectedImage: "ghcr.io/eliware/gluster-debian:1",
    imageInputsMatch,
    env: (_name, fallback) => fallback,
    exists: async () => false,
    run: jest.fn(),
    readFile: jest.fn(),
    repoRoot: "/repo",
  });
  expect(result).toBe(false);
  expect(imageInputsMatch).not.toHaveBeenCalled();
});
