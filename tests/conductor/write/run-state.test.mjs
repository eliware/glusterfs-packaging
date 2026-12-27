import { test, expect, jest } from "@jest/globals";
import writeConductorRunState from "../../../src/conductor/write/run-state.mjs";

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

test("coordinates fulfilled lanes and returns their state", async () => {
  const input = setup({
    runLane: async () => ({ changed: true, candidate: "/private/candidate" }),
  });
  const result = await writeConductorRunState(input);
  expect(result.next.checkpoints.lane1.changed).toBe(true);
  expect(input.atomicWrite).toHaveBeenCalled();
});

test("delegates rejected lane results to failure recording", async () => {
  process.exitCode = 0;
  const input = setup({
    runLane: async () => {
      throw new Error("lane failed");
    },
  });
  const result = await writeConductorRunState(input);
  expect(result.next.checkpoints.lane1).toMatchObject({ status: "failed", source_commit: "abc" });
  expect(input.notifyFailure).toHaveBeenCalled();
  process.exitCode = 0;
});

test("throws a no-op signal when every lane stayed current", async () => {
  await expect(
    writeConductorRunState(setup({ runLane: async () => ({ changed: false }) })),
  ).rejects.toBeInstanceOf(NoOpRun);
});

test("does not throw a no-op signal during a dry run", async () => {
  await expect(
    writeConductorRunState(setup({ dryRun: true, runLane: async () => ({ changed: false }) })),
  ).resolves.toHaveProperty("next");
});

test("records publication failures even when lanes stayed current", async () => {
  process.exitCode = 0;
  const input = setup({
    runLane: async () => ({ changed: false }),
    publicationErrors: [{ label: "lane1" }],
  });
  await expect(writeConductorRunState(input)).resolves.toHaveProperty("next");
  expect(input.log).toHaveBeenCalledWith("publication failures", "lane1");
  expect(process.exitCode).toBe(1);
  process.exitCode = 0;
});
