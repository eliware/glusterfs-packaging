import { test, expect, jest } from "@jest/globals";
import writeConductorRunState from "../../../src/conductor/write/run-state.mjs";

jest.useFakeTimers();
jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
class NoOpRun extends Error {
  constructor(...args) {
    super("no-op");
    this.args = args;
  }
}
const setup = (overrides = {}) => ({
  lanes: [{ id: "lane1", sourceCommit: "abc" }],
  runLane: async () => ({ changed: true }),
  publicationQueue: Promise.resolve(),
  publicationErrors: [],
  dryRun: false,
  runId: "r1",
  inputs: {},
  previous: { checkpoints: {}, runs: [] },
  stageCheckpoints: new Map(),
  baseImageReference: () => "base",
  baseDigest: () => "sha256:base",
  notifyFailure: jest.fn(),
  log: jest.fn(),
  NoOpRun,
  metadataVersion: 1,
  stateFile: "/state.json",
  atomicWrite: jest.fn(async () => {}),
  ...overrides,
});

test("persists fulfilled lane state", async () => {
  const input = setup({
    runLane: async () => ({
      changed: true,
      candidate: "/private/candidate",
      build: { build_log: "/private/log" },
    }),
  });
  const result = await writeConductorRunState(input);
  expect(result.next.checkpoints.lane1.changed).toBe(true);
  expect(input.atomicWrite).toHaveBeenCalled();
  const published = JSON.parse(input.atomicWrite.mock.calls[0][1]);
  expect(published.checkpoints.lane1).not.toHaveProperty("candidate");
  expect(published.checkpoints.lane1.build).not.toHaveProperty("build_log");
  expect(result.next.checkpoints.lane1).not.toHaveProperty("candidate");
  expect(result.next.runs[0].results[0].build).not.toHaveProperty("build_log");
});

test("records rejected lanes and publication errors", async () => {
  process.exitCode = 0;
  const input = setup({
    runLane: async () => {
      throw new Error("lane failed");
    },
    publicationErrors: [{ label: "lane1" }],
    previous: { checkpoints: { lane1: { old: true } }, runs: [] },
  });
  const result = await writeConductorRunState(input);
  expect(result.next.checkpoints.lane1).toMatchObject({
    status: "failed",
    old: true,
    base_image: "base",
  });
  expect(input.notifyFailure).toHaveBeenCalled();
  expect(process.exitCode).toBe(1);
  process.exitCode = 0;
});

test("handles string failures and dry runs without writing state", async () => {
  const input = setup({
    runLane: async () => {
      throw "failed";
    },
    dryRun: true,
  });
  const result = await writeConductorRunState(input);
  expect(result.next.runs[0].results[0]).toMatchObject({
    status: "failed",
    error: "The operation failed. See the local conductor logs.",
  });
  expect(input.atomicWrite).not.toHaveBeenCalled();
});

test("throws a no-op signal when every lane stayed current", async () => {
  await expect(
    writeConductorRunState(setup({ runLane: async () => ({ changed: false }) })),
  ).rejects.toBeInstanceOf(NoOpRun);
});

test("records publication failures even when lanes stayed current", async () => {
  process.exitCode = 0;
  const input = setup({
    runLane: async () => ({ changed: false }),
    publicationErrors: [{ label: "lane1" }],
  });
  await expect(writeConductorRunState(input)).resolves.toHaveProperty("next");
  expect(process.exitCode).toBe(1);
  process.exitCode = 0;
});

test("starts a run history when the previous record has no run list", async () => {
  const result = await writeConductorRunState(setup({ previous: { checkpoints: {} } }));
  expect(result.next.runs).toHaveLength(1);
  expect(result.next.runs[0].run_id).toBe("r1");
});
