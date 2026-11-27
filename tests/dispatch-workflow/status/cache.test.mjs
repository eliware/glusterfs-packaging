import { expect, jest, test } from "@jest/globals";

jest.useFakeTimers();
jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

let cacheText = "";
let cacheAge = null;
let lockAge = null;
let lockExists = false;
const files = {
  mkdir: jest.fn(async (directory) => {
    if (String(directory).endsWith(".lock") && lockExists)
      throw Object.assign(new Error("exists"), { code: "EEXIST" });
    if (String(directory).endsWith(".lock")) lockExists = true;
  }),
  readFile: jest.fn(async (file) => {
    if (String(file).endsWith("github-status.json") && cacheText) return cacheText;
    throw Object.assign(new Error("missing"), { code: "ENOENT" });
  }),
  rm: jest.fn(async (file) => {
    if (String(file).endsWith(".lock")) lockExists = false;
  }),
  stat: jest.fn(async (file) => {
    if (String(file).endsWith(".lock") && lockAge !== null) return { mtimeMs: lockAge };
    if (String(file).endsWith("github-status.json") && cacheAge !== null)
      return { mtimeMs: cacheAge };
    throw Object.assign(new Error("missing"), { code: "ENOENT" });
  }),
  writeFile: jest.fn(async (_file, value) => {
    cacheText = value;
    cacheAge = Date.now() + 10000;
  }),
};
jest.unstable_mockModule("node:fs/promises", () => files);
const { default: createWorkflowStatusCache } =
  await import("../../../src/dispatch-workflow/status/cache.mjs");

const create = (overrides = {}) =>
  createWorkflowStatusCache({
    env: (_name, fallback) => fallback,
    runGh: jest.fn(async () => ({
      stdout: JSON.stringify([{ databaseId: 7, status: "completed", conclusion: "success" }]),
    })),
    sleep: jest.fn(async () => {}),
    statusCacheLock: "/cache/github-status.json.lock",
    statusCachePath: "/cache/github-status.json",
    statusCacheTtlMs: 10000,
    ...overrides,
  });
const reset = () => {
  cacheText = "";
  cacheAge = null;
  lockAge = null;
  lockExists = false;
  jest.clearAllMocks();
};

test("reads cached status and refreshes missing run IDs", async () => {
  reset();
  cacheText = JSON.stringify({ runs: [{ databaseId: 7, status: "completed" }] });
  cacheAge = Date.now() + 10000;
  const status = create();
  await expect(status.getRunStatus(7)).resolves.toMatchObject({ status: "completed" });
  await expect(status.getRunStatus(8)).resolves.toBeUndefined();
});

test("writes a new cache under a lock and releases the lock", async () => {
  reset();
  const status = create();
  await expect(status.refreshStatusCache()).resolves.toMatchObject({ runs: [{ databaseId: 7 }] });
  expect(files.writeFile).toHaveBeenCalledTimes(1);
  expect(files.rm).toHaveBeenCalledWith("/cache/github-status.json.lock", {
    recursive: true,
    force: true,
  });
});

test("uses a fresh cache after acquiring the refresh lock", async () => {
  reset();
  cacheText = JSON.stringify({ runs: [{ databaseId: 12, status: "queued" }] });
  cacheAge = Date.now() + 10000;
  const runGh = jest.fn();
  const status = create({ runGh });
  await expect(status.refreshStatusCache()).resolves.toMatchObject({
    runs: [{ databaseId: 12, status: "queued" }],
  });
  expect(runGh).not.toHaveBeenCalled();
  expect(files.rm).toHaveBeenCalledWith("/cache/github-status.json.lock", {
    recursive: true,
    force: true,
  });
});

test("uses a fresh cache while waiting for another process lock", async () => {
  reset();
  lockExists = true;
  lockAge = Date.now();
  cacheText = JSON.stringify({ runs: [{ databaseId: 9 }] });
  cacheAge = Date.now() + 10000;
  const status = create();
  await expect(status.refreshStatusCache()).resolves.toMatchObject({ runs: [{ databaseId: 9 }] });
});

test("removes stale locks and reports lock wait timeouts", async () => {
  reset();
  lockExists = true;
  lockAge = Date.now() - 200000;
  const status = create();
  await status.refreshStatusCache();
  reset();
  lockExists = true;
  lockAge = Date.now();
  const timeout = create({
    env: (name, fallback) => (name === "CONDUCTOR_GH_STATUS_LOCK_ATTEMPTS" ? "1" : fallback),
  });
  await expect(timeout.refreshStatusCache()).rejects.toThrow(
    "timed out waiting for GitHub status cache",
  );
});

test("starts a refresh when no cached run status exists", async () => {
  reset();
  const status = create();
  await expect(status.getRunStatus(7)).resolves.toMatchObject({ databaseId: 7 });
});

test("ignores an expired status cache", async () => {
  reset();
  cacheText = JSON.stringify({ runs: [{ databaseId: 5 }] });
  cacheAge = Date.now() - 20000;
  await expect(create().readStatusCache()).resolves.toBeNull();
});

test("rethrows lock creation errors that do not mean another process owns the lock", async () => {
  reset();
  const failure = Object.assign(new Error("permission denied"), { code: "EACCES" });
  files.mkdir
    .mockImplementationOnce(async () => {})
    .mockImplementationOnce(async () => {
      throw failure;
    });
  await expect(create().refreshStatusCache()).rejects.toBe(failure);
  files.mkdir.mockImplementation(async (directory) => {
    if (String(directory).endsWith(".lock") && lockExists)
      throw Object.assign(new Error("exists"), { code: "EEXIST" });
    if (String(directory).endsWith(".lock")) lockExists = true;
  });
});
