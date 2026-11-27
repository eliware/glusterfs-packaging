import { beforeEach, jest, test, expect } from "@jest/globals";

let status;
const runGh = jest.fn(async () => ({ stdout: "ok" }));
const findRun = jest.fn(async () => ({ databaseId: 7 }));
const getRunStatus = jest.fn(async () => status);
const writeStatus = jest.fn(async () => {});
const readWorkflowLogLines = jest.fn(async () => 0);
const downloadWorkflowResult = jest.fn(async () => {});
const run = jest.fn(async () => ({ stdout: "" }));
const environmentValues = new Map();
jest.unstable_mockModule("node:fs/promises", () => ({
  mkdir: jest.fn(),
  readFile: jest.fn(),
  readdir: jest.fn(),
  rm: jest.fn(),
}));
jest.unstable_mockModule("../src/lib.mjs", () => ({
  env: (name, fallback) => environmentValues.get(name) ?? fallback,
  repoRoot: "/repo",
  run,
  tempDir: jest.fn(async () => "/tmp"),
}));
jest.unstable_mockModule("../src/progress-estimate/estimate.mjs", () => ({
  default: () => ({ percent: 100, etaSeconds: 0, lines: 0, target: 0 }),
}));
jest.unstable_mockModule("../src/progress-estimate/format-eta.mjs", () => ({
  default: () => "done",
}));
jest.unstable_mockModule("../src/dispatch-workflow/github.mjs", () => ({
  default: () => ({ findRun, runGh }),
}));
jest.unstable_mockModule("../src/dispatch-workflow/status/cache.mjs", () => ({
  default: () => ({ getRunStatus }),
}));
jest.unstable_mockModule("../src/dispatch-workflow/status/writer.mjs", () => ({
  default: () => writeStatus,
}));
jest.unstable_mockModule("../src/dispatch-workflow/local-log-lines.mjs", () => ({
  default: readWorkflowLogLines,
}));
jest.unstable_mockModule("../src/dispatch-workflow/download-result.mjs", () => ({
  default: downloadWorkflowResult,
}));
const { default: dispatchWorkflow } = await import("../src/dispatch-workflow.mjs");

beforeEach(() => {
  runGh.mockReset().mockResolvedValue({ stdout: "ok" });
  findRun.mockReset().mockResolvedValue({ databaseId: 7 });
  getRunStatus.mockReset().mockImplementation(async () => status);
  writeStatus.mockReset().mockResolvedValue(undefined);
  readWorkflowLogLines.mockReset().mockResolvedValue(0);
  downloadWorkflowResult.mockReset().mockResolvedValue(undefined);
  run.mockReset().mockResolvedValue({ stdout: "" });
  environmentValues.clear();
});

test("dispatch workflow sends a job, monitors it, and retrieves its result", async () => {
  const originalArgv = process.argv;
  process.argv = [
    "node",
    "dispatch-workflow.mjs",
    "--workflow",
    "build.yml",
    "--artifact",
    "result",
  ];
  status = { status: "completed", conclusion: "success" };
  try {
    await dispatchWorkflow();
    expect(runGh).toHaveBeenCalledWith(
      expect.arrayContaining(["workflow", "run", "build.yml"]),
      "build.yml dispatch",
    );
    expect(writeStatus).toHaveBeenLastCalledWith(expect.objectContaining({ state: "success" }));
    expect(downloadWorkflowResult).toHaveBeenCalledWith(
      expect.objectContaining({ artifact: "result", runId: 7 }),
    );
  } finally {
    process.argv = originalArgv;
  }
});

test("dispatch workflow requires workflow and artifact arguments", async () => {
  const originalArgv = process.argv;
  process.argv = ["node", "dispatch-workflow.mjs"];
  try {
    await expect(dispatchWorkflow()).rejects.toThrow("missing --workflow");
  } finally {
    process.argv = originalArgv;
  }
});

test("retries a transient dispatch and waits for the run to appear", async () => {
  const originalArgv = process.argv;
  process.argv = [
    "node",
    "dispatch-workflow.mjs",
    "--workflow",
    "build.yml",
    "--artifact",
    "result",
    "--candidate_id",
    "candidate-1",
    "--workspace_dir",
    "workspace",
    "--extra",
    "value",
  ];
  environmentValues.set("CONDUCTOR_STATUS_DIR", "status");
  runGh
    .mockRejectedValueOnce(new Error("temporary network error"))
    .mockResolvedValueOnce({ stdout: "accepted" });
  findRun
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ databaseId: 9 });
  status = { status: "completed", conclusion: "success" };
  jest.useFakeTimers({ now: 1_000 });
  try {
    const operation = dispatchWorkflow();
    await jest.advanceTimersByTimeAsync(2000);
    await expect(operation).resolves.toBeUndefined();
  } finally {
    jest.useRealTimers();
    process.argv = originalArgv;
    environmentValues.clear();
  }
  expect(runGh).toHaveBeenCalledTimes(2);
  expect(downloadWorkflowResult).toHaveBeenCalledWith(expect.objectContaining({ runId: 9 }));
});

test("stops a permanent dispatch failure before checking for a run", async () => {
  const originalArgv = process.argv;
  process.argv = [
    "node",
    "dispatch-workflow.mjs",
    "--workflow",
    "build.yml",
    "--artifact",
    "result",
  ];
  const failure = Object.assign(new Error("invalid workflow"), {
    code: "GITHUB_PERMANENT_ERROR",
  });
  runGh.mockRejectedValueOnce(failure);
  try {
    await expect(dispatchWorkflow()).rejects.toBe(failure);
  } finally {
    process.argv = originalArgv;
  }
});

test("accepts a run found after a transient dispatch error", async () => {
  const originalArgv = process.argv;
  process.argv = [
    "node",
    "dispatch-workflow.mjs",
    "--workflow",
    "build.yml",
    "--artifact",
    "result",
  ];
  runGh.mockRejectedValueOnce(new Error("connection lost"));
  findRun.mockResolvedValueOnce({ databaseId: 11 });
  status = { status: "completed", conclusion: "success" };
  try {
    await expect(dispatchWorkflow({ sleep: async () => {} })).resolves.toBeUndefined();
  } finally {
    process.argv = originalArgv;
  }
  expect(downloadWorkflowResult).toHaveBeenCalledWith(expect.objectContaining({ runId: 7 }));
});

test("throws after the last transient dispatch attempt", async () => {
  const originalArgv = process.argv;
  process.argv = [
    "node",
    "dispatch-workflow.mjs",
    "--workflow",
    "build.yml",
    "--artifact",
    "result",
  ];
  const failure = new Error("connection lost");
  runGh.mockRejectedValue(failure);
  findRun.mockResolvedValue(null);
  try {
    await expect(dispatchWorkflow({ sleep: async () => {} })).rejects.toBe(failure);
  } finally {
    process.argv = originalArgv;
  }
  expect(runGh).toHaveBeenCalledTimes(3);
  expect(findRun).toHaveBeenCalledTimes(3);
});

test("fails when GitHub never publishes the dispatched run", async () => {
  const originalArgv = process.argv;
  process.argv = [
    "node",
    "dispatch-workflow.mjs",
    "--workflow",
    "build.yml",
    "--artifact",
    "result",
  ];
  runGh.mockResolvedValue({ stdout: "accepted" });
  findRun.mockResolvedValue(null);
  try {
    const operation = dispatchWorkflow({ sleep: async () => {} });
    await expect(operation).rejects.toThrow("could not find dispatched build.yml run");
  } finally {
    process.argv = originalArgv;
  }
  expect(findRun).toHaveBeenCalledTimes(90);
});
