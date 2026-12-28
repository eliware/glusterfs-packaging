import { expect, jest, test } from "@jest/globals";
import collectConductorResults from "../../../src/conductor/write/results.mjs";

test("collects lane results after publication work completes", async () => {
  const lane = { id: "rpm" };
  const runLane = jest.fn(async () => ({ changed: true }));
  const publicationQueue = Promise.resolve();
  await expect(
    collectConductorResults({
      lanes: [lane],
      runLane,
      publicationQueue,
      publicationErrors: [],
      dryRun: false,
      runId: "run",
      inputs: {},
      NoOpRun: Error,
      log: jest.fn(),
    }),
  ).resolves.toMatchObject([{ status: "fulfilled", value: { changed: true } }]);
  expect(runLane).toHaveBeenCalledWith(lane, 0, [lane]);
});

test("marks publication failures and rejects a no-op run", async () => {
  const oldExitCode = process.exitCode;
  process.exitCode = undefined;
  try {
    await collectConductorResults({
      lanes: [],
      runLane: jest.fn(),
      publicationQueue: Promise.resolve(),
      publicationErrors: [{ label: "publish" }],
      dryRun: false,
      runId: "run",
      inputs: {},
      NoOpRun: Error,
      log: jest.fn(),
    });
    expect(process.exitCode).toBe(1);
    await expect(
      collectConductorResults({
        lanes: [{ id: "rpm" }],
        runLane: async () => ({ changed: false }),
        publicationQueue: Promise.resolve(),
        publicationErrors: [],
        dryRun: false,
        runId: "run",
        inputs: {},
        NoOpRun: Error,
        log: jest.fn(),
      }),
    ).rejects.toThrow();
  } finally {
    process.exitCode = oldExitCode;
  }
});
