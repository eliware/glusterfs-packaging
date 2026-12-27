import { expect, jest, test } from "@jest/globals";
import writeConductorState from "../../../src/conductor/write/state.mjs";

const input = (overrides = {}) => ({
  metadataVersion: 1,
  runId: "run-1",
  inputs: { version: "11.2" },
  checkpoints: { lane: { candidate: "/private/candidate", build: { build_log: "/private/log" } } },
  results: [
    { status: "fulfilled", value: { candidate: "/private/candidate", changed: true } },
    { status: "rejected", reason: new Error("lane failed") },
  ],
  previous: { checkpoints: {}, runs: [{ run_id: "old" }] },
  dryRun: false,
  stateFile: "/state.json",
  atomicWrite: jest.fn(async () => {}),
  ...overrides,
});

test("builds and persists a sanitized run state", async () => {
  const values = input();
  const state = await writeConductorState(values);
  expect(state.checkpoints.lane).not.toHaveProperty("candidate");
  expect(state.checkpoints.lane.build).not.toHaveProperty("build_log");
  expect(state.runs[0].run_id).toBe("old");
  expect(state.runs[1].results[0]).not.toHaveProperty("candidate");
  expect(state.runs[1].results[1].status).toBe("failed");
  expect(values.atomicWrite).toHaveBeenCalledWith(
    "/state.json",
    expect.stringContaining('"run_id": "run-1"'),
  );
});

test("skips persistence during dry runs and starts missing run history", async () => {
  const values = input({ dryRun: true, previous: { checkpoints: {} }, results: [] });
  const state = await writeConductorState(values);
  expect(state.runs).toHaveLength(1);
  expect(values.atomicWrite).not.toHaveBeenCalled();
});
