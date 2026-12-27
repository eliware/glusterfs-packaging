import { expect, jest, test } from "@jest/globals";
import recordLaneFailures from "../../../src/conductor/write/lane-failures.mjs";

const setup = (reason) => ({
  lanes: [
    { id: "lane1", sourceCommit: "abc" },
    { id: "lane2", sourceCommit: "def" },
  ],
  results: [
    { status: "rejected", reason },
    { status: "fulfilled", value: { changed: true } },
  ],
  checkpoints: { lane2: { changed: true } },
  stageCheckpoints: new Map([["lane1", { stage: "image", recoverable: "new" }]]),
  previous: { checkpoints: { lane1: { stage: "package", previous: true, recoverable: "old" } } },
  runId: "run-1",
  baseImageReference: () => "base",
  baseDigest: () => "sha256:base",
  notifyFailure: jest.fn(async () => {}),
  log: jest.fn(),
  now: () => new Date("2026-12-27T08:30:00Z"),
});

test("records failed lane checkpoints and notifies the operator", async () => {
  const input = setup(new Error("lane failed"));
  await recordLaneFailures(input);
  expect(input.checkpoints.lane1).toMatchObject({
    stage: "image",
    recoverable: "new",
    previous: true,
    status: "failed",
    failed_at: "2026-12-27T08:30:00.000Z",
    error: expect.stringContaining("lane failed"),
    source_commit: "abc",
    base_image: "base",
    base_image_digest: "sha256:base",
  });
  expect(input.checkpoints.lane2).toEqual({ changed: true });
  expect(input.log).toHaveBeenCalledWith(
    "lane1: failed",
    expect.stringContaining("Error: lane failed"),
  );
  expect(input.notifyFailure).toHaveBeenCalledWith("lane1 failed", expect.any(Error), [
    { name: "Run", value: "run-1" },
  ]);
});

test("records string failures with a plain error summary", async () => {
  const input = setup("failed");
  delete input.now;
  await recordLaneFailures(input);
  expect(input.checkpoints.lane1.error).toBe("failed");
  expect(input.checkpoints.lane1.failed_at).toMatch(/^\d{4}-\d\d-\d\dT/);
  expect(input.log).toHaveBeenCalledWith("lane1: failed", "failed");
});

test("records a failed lane without prior or stage checkpoints", async () => {
  const input = setup(new Error("lane failed"));
  input.previous = { checkpoints: {} };
  input.stageCheckpoints = new Map();
  await recordLaneFailures(input);
  expect(input.checkpoints.lane1).toMatchObject({ status: "failed", source_commit: "abc" });
});
