import { test, expect, jest } from "@jest/globals";
import monitorWorkflow from "../../src/dispatch-workflow/monitor.mjs";

test("records progress and completes a successful workflow", async () => {
  const writeStatus = jest.fn();
  const status = { status: "completed", conclusion: "success" };
  await expect(
    monitorWorkflow({
      getRunStatus: async () => status,
      readLogLines: async () => 5,
      estimateBuildProgress: () => ({ percent: 100, etaSeconds: 0, lines: 5, target: 5 }),
      formatEta: () => "done",
      writeStatus,
      monitorTimeoutMs: 1000,
      workflow: "build.yml",
      runId: 7,
      sleep: async () => {},
      pollIntervalMs: 1,
    }),
  ).resolves.toBe(status);
  expect(writeStatus).toHaveBeenLastCalledWith({
    run_id: 7,
    state: "success",
    conclusion: "success",
  });
});

test("retries status errors and rejects failed workflows", async () => {
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  const writeStatus = jest.fn();
  const getRunStatus = jest
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({ status: "completed", conclusion: "failure" });
  await expect(
    monitorWorkflow({
      getRunStatus,
      readLogLines: async () => 0,
      estimateBuildProgress: () => ({ percent: 0, etaSeconds: null, lines: 0, target: 5 }),
      formatEta: () => "unknown",
      writeStatus,
      monitorTimeoutMs: 1000,
      workflow: "build.yml",
      runId: 7,
      sleep: async () => {},
      pollIntervalMs: 1,
    }),
  ).rejects.toThrow("finished with failure");
  expect(writeStatus).toHaveBeenCalledWith({ state: "status_query_failed", error: "offline" });
  consoleError.mockRestore();
});

test("handles missing status and polls active workflows", async () => {
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  const statuses = [undefined, { status: "" }, { status: "completed", conclusion: "success" }];
  const sleep = jest.fn(async () => {});
  const writeStatus = jest.fn();
  await monitorWorkflow({
    getRunStatus: async () => statuses.shift(),
    readLogLines: async () => 1,
    estimateBuildProgress: () => ({ percent: 1, etaSeconds: 1, lines: 1, target: 2 }),
    formatEta: () => "soon",
    writeStatus,
    monitorTimeoutMs: 1000,
    workflow: "build.yml",
    runId: 7,
    sleep,
    pollIntervalMs: 1,
  });
  expect(sleep).toHaveBeenCalledTimes(2);
  expect(writeStatus).toHaveBeenCalledWith(expect.objectContaining({ state: "unknown" }));
  consoleError.mockRestore();
});

test("reports unknown conclusions", async () => {
  await expect(
    monitorWorkflow({
      getRunStatus: async () => ({ status: "completed" }),
      readLogLines: async () => 0,
      estimateBuildProgress: () => ({ percent: 0, etaSeconds: null, lines: 0, target: 5 }),
      formatEta: () => "unknown",
      writeStatus: async () => {},
      monitorTimeoutMs: 1000,
      workflow: "build.yml",
      runId: 7,
      sleep: async () => {},
      pollIntervalMs: 1,
    }),
  ).rejects.toThrow("finished with unknown conclusion");
});

test("stops when the monitor deadline expires", async () => {
  await expect(
    monitorWorkflow({
      getRunStatus: async () => ({ status: "in_progress" }),
      readLogLines: async () => 0,
      estimateBuildProgress: () => ({ percent: 0, etaSeconds: null, lines: 0, target: 5 }),
      formatEta: () => "unknown",
      writeStatus: async () => {},
      monitorTimeoutMs: 0,
      workflow: "build.yml",
      runId: 7,
      sleep: async () => {},
      pollIntervalMs: 1,
    }),
  ).rejects.toThrow("exceeded monitoring deadline");
});
