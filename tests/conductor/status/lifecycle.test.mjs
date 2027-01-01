import { afterEach, beforeEach, test, expect, jest } from "@jest/globals";
import path from "node:path";

const files = new Map();
const directories = new Set(["/status"]);
const fs = {
  constants: { O_RDONLY: 0, O_NOFOLLOW: 1, O_NONBLOCK: 2 },
  open: jest.fn(async (file) => ({
    stat: async () => ({ isFile: () => true, nlink: 1 }),
    readFile: () => fs.readFile(file),
    close: jest.fn(),
  })),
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
const { default: createConductorStatusLifecycle } =
  await import("../../../src/conductor/status/lifecycle.mjs");
const root = "/status";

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

test("writes local status and starts the report lifecycle", async () => {
  const log = jest.fn();
  const report = jest.fn(async () => {});
  const createReporter = jest.fn(() => report);
  const status = createConductorStatusLifecycle(
    { directory: root, runId: "run-1", log },
    { createReporter },
  );
  await status.localStatus("lane / stable", "Lane A", "build").update("in_progress");
  const documentPath = path.join(root, "local-lane-stable.json");
  const document = JSON.parse(files.get(documentPath));
  expect(document).toMatchObject({ label: "Lane A", stage: "build", run_id: "run-1" });

  process.env.CONDUCTOR_STATUS_REPORTS = "1";
  status.start();
  await jest.advanceTimersByTimeAsync(10000);
  status.stop();
  expect(createReporter).toHaveBeenCalledWith({
    directory: root,
    log,
    readReports: expect.any(Function),
  });
  expect(report).toHaveBeenCalledTimes(1);
});

test("stops the reporter when the status lifecycle stops", async () => {
  const log = jest.fn();
  const report = jest.fn(async () => {});
  const status = createConductorStatusLifecycle(
    { directory: root, runId: "run-2", log },
    { createReporter: () => report },
  );
  process.env.CONDUCTOR_STATUS_REPORTS = "1";
  status.start();
  await jest.advanceTimersByTimeAsync(10000);
  status.stop();
  const callsAfterStop = report.mock.calls.length;
  await jest.advanceTimersByTimeAsync(10000);
  expect(report).toHaveBeenCalledTimes(callsAfterStop);
});

test("skips disabled and empty reports and logs report failures", async () => {
  const log = jest.fn();
  const status = createConductorStatusLifecycle({ directory: root, runId: "run-3", log });
  status.start();
  status.stop();
  expect(jest.getTimerCount()).toBe(0);
  process.env.CONDUCTOR_STATUS_REPORTS = "1";
  directories.add(path.join(root, "empty"));
  const empty = createConductorStatusLifecycle({
    directory: path.join(root, "empty"),
    runId: "run-3",
    log,
  });
  empty.start();
  await jest.advanceTimersByTimeAsync(10000);
  empty.stop();
  expect(log).not.toHaveBeenCalled();

  const brokenLog = jest.fn();
  const broken = createConductorStatusLifecycle(
    { directory: root, runId: "run-4", log: brokenLog },
    {
      createReporter: () => async () => {
        throw new Error("report failed");
      },
    },
  );
  broken.start();
  await jest.advanceTimersByTimeAsync(10000);
  broken.stop();
  expect(brokenLog).toHaveBeenCalledWith("status report failed", "report failed");
});
