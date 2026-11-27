import { afterEach, beforeEach, test, expect, jest } from "@jest/globals";
import path from "node:path";

const files = new Map();
const directories = new Set(["/status", "C:\\status"]);
const fs = {
  readdir: jest.fn(async (directory) => {
    if (!directories.has(String(directory))) throw new Error("missing directory");
    return [...files.keys()]
      .filter((file) => path.dirname(file) === String(directory))
      .map((file) => path.basename(file));
  }),
  readFile: jest.fn(async (file) => {
    if (!files.has(String(file))) throw new Error("missing file");
    return files.get(String(file));
  }),
  rename: jest.fn(async (from, to) => {
    if (!files.has(String(from))) throw new Error("missing temp file");
    files.set(String(to), files.get(String(from)));
    files.delete(String(from));
  }),
  writeFile: jest.fn(async (file, content) => files.set(String(file), String(content))),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: createConductorStatus } = await import("../../src/conductor/logging.mjs");
const root = "C:\\status";

beforeEach(() => {
  files.clear();
  directories.clear();
  directories.add(root);
  process.env.CONDUCTOR_STATUS_REPORTS = "0";
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("writes local status and reports sorted visible status files", async () => {
  const log = jest.fn();
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  const status = createConductorStatus({ directory: root, runId: "run-1", log });
  await status.localStatus("lane / stable", "Lane A", "build").update("in_progress");
  const documentPath = path.join(root, "local-lane-stable.json");
  const document = JSON.parse(files.get(documentPath));
  expect(document).toMatchObject({ label: "Lane A", stage: "build", run_id: "run-1" });

  files.set(path.join(root, "b.json"), JSON.stringify({ state: "queued", label: "B" }));
  files.set(
    path.join(root, "a.json"),
    JSON.stringify({ state: "in_progress", label: "A", log_file: path.join(root, "run.log") }),
  );
  files.set(path.join(root, "run.log"), "one\n\ntwo\n");
  files.set(path.join(root, "ignored.json"), JSON.stringify({ state: "completed" }));

  process.env.CONDUCTOR_STATUS_REPORTS = "1";
  status.start();
  await jest.advanceTimersByTimeAsync(10000);
  status.stop();

  expect(log).toHaveBeenNthCalledWith(1, "status report");
  expect(log).toHaveBeenNthCalledWith(2, expect.stringContaining("lane=A"));
  expect(log).toHaveBeenNthCalledWith(3, expect.stringContaining("lane=B"));
  expect(output).toHaveBeenCalledWith("====================================");
});

test("ignores a missing log file and stops when the report directory is absent", async () => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  const log = jest.fn();
  const status = createConductorStatus({ directory: root, runId: "run-2", log });
  files.set(
    path.join(root, "a.json"),
    JSON.stringify({ state: "failure", label: "A", log_file: path.join(root, "missing.log") }),
  );
  process.env.CONDUCTOR_STATUS_REPORTS = "1";
  status.start();
  await jest.advanceTimersByTimeAsync(10000);
  expect(log).toHaveBeenCalledWith("status report");

  directories.delete(root);
  await jest.advanceTimersByTimeAsync(10000);
  status.stop();
});

test("skips disabled and empty reports and logs report failures", async () => {
  const log = jest.fn();
  const status = createConductorStatus({ directory: root, runId: "run-3", log });
  status.start();
  status.stop();
  expect(jest.getTimerCount()).toBe(0);
  process.env.CONDUCTOR_STATUS_REPORTS = "1";
  directories.add(path.join(root, "empty"));
  const empty = createConductorStatus({ directory: path.join(root, "empty"), runId: "run-3", log });
  empty.start();
  await jest.advanceTimersByTimeAsync(10000);
  empty.stop();
  expect(log).not.toHaveBeenCalled();

  const brokenLog = jest.fn((message) => {
    if (message === "status report") throw new Error("logger failed");
  });
  const broken = createConductorStatus({ directory: root, runId: "run-4", log: brokenLog });
  files.set(path.join(root, "broken.json"), JSON.stringify({ state: "queued" }));
  broken.start();
  await jest.advanceTimersByTimeAsync(10000);
  broken.stop();
  expect(brokenLog).toHaveBeenCalledWith("status report failed", "logger failed");
});
