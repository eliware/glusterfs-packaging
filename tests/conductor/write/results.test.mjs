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
  expect(runLane).toHaveBeenCalledWith(lane);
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
test("finishes stable before rolling even on failure", async () => {
  const events = [];
  const results = await collectConductorResults({
    lanes: ["stable", "rolling"],
    publicationErrors: [],
    runLane: async (lane) => {
      events.push(lane);
      await Promise.resolve();
      events.push(lane + " done");
      if (lane === "stable") throw new Error("failure");
      return { changed: true };
    },
  });
  expect(events).toEqual(["stable", "stable done", "rolling", "rolling done"]);
  expect(results.map((item) => item.status)).toEqual(["rejected", "fulfilled"]);
});
test("does not dispatch unresolved sources and continues the other lane", async () => {
  const reason = new Error("source unavailable");
  const runLane = jest.fn(async () => ({ changed: true }));
  const results = await collectConductorResults({
    lanes: [{ upstreamError: reason }, { id: "rolling" }],
    runLane,
    publicationErrors: [],
  });
  expect(results[0]).toEqual({ status: "rejected", reason });
  expect(runLane).toHaveBeenCalledTimes(1);
  expect(runLane).toHaveBeenCalledWith({ id: "rolling" });
});
