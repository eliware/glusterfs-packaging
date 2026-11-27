import { afterEach, beforeEach, test, expect, jest } from "@jest/globals";
import createFsPromisesMock from "../../../test-fixtures/mocks/fs-promises.mjs";

let mkdirResults = [];
let readResult = '{"pid":7}';
let statResult = { mtimeMs: Date.now() - 300000 };
const mockFs = createFsPromisesMock(jest);
const fs = mockFs.api;
const createDirectory = fs.mkdir.getMockImplementation();
fs.mkdir.mockImplementation(async (...args) => {
  const result = mkdirResults.shift();
  if (result instanceof Error) throw result;
  await createDirectory(...args);
  return result;
});
fs.readFile.mockImplementation(async () => {
  if (readResult instanceof Error) throw readResult;
  return readResult;
});
fs.stat.mockImplementation(async () => statResult);
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: createLocalStageLock } = await import("../../../src/conductor/stage/lock.mjs");

const errorWithCode = (code, message = code) => Object.assign(new Error(message), { code });
const reset = () => {
  mkdirResults = [];
  readResult = '{"pid":7}';
  statResult = { mtimeMs: Date.now() - 300000 };
  mockFs.files.clear();
  mockFs.directories.clear();
  mockFs.directories.add("/");
  mockFs.directories.add("/state");
  jest.clearAllMocks();
};

beforeEach(() => {
  reset();
  delete process.env.CONDUCTOR_LOCAL_LOCK_WAIT_MS;
  delete process.env.CONDUCTOR_LOCAL_LOCK_STALE_MS;
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("runs stage work and removes its lock, including after task failure", async () => {
  const log = jest.fn();
  const withLock = createLocalStageLock({ stateRoot: "/state", log });
  await expect(withLock("packages", async () => "done")).resolves.toBe("done");
  expect(fs.mkdir).toHaveBeenCalledWith("/state/local-packages.lock");
  expect(JSON.parse(fs.writeFile.mock.calls[0][1])).toMatchObject({ stage: "packages" });
  expect(fs.rm).toHaveBeenCalledWith("/state/local-packages.lock", {
    recursive: true,
    force: true,
  });

  const failed = new Error("stage failed");
  const rejected = withLock("packages", async () => Promise.reject(failed));
  const recovery = withLock("packages", async () => "recovered");
  await expect(rejected).rejects.toBe(failed);
  await expect(recovery).resolves.toBe("recovered");
  expect(fs.rm).toHaveBeenCalledTimes(3);
});

test("serializes tasks for one stage and allows other stage queues", async () => {
  const withLock = createLocalStageLock({ stateRoot: "/state", log: jest.fn() });
  let release;
  const first = withLock("same", () => new Promise((resolve) => (release = resolve)));
  const second = withLock("same", async () => "second");
  const other = withLock("other", async () => "other");
  await expect(other).resolves.toBe("other");
  expect(fs.mkdir).toHaveBeenCalledTimes(2);
  release("first");
  await expect(first).resolves.toBe("first");
  await expect(second).resolves.toBe("second");
  expect(fs.mkdir).toHaveBeenCalledTimes(3);
});

test("waits for an active owner and retries after the lock becomes available", async () => {
  jest.useFakeTimers();
  process.env.CONDUCTOR_LOCAL_LOCK_WAIT_MS = "1";
  mkdirResults = [errorWithCode("EEXIST"), undefined];
  const kill = jest.spyOn(process, "kill").mockImplementation(() => true);
  const log = jest.fn();
  const withLock = createLocalStageLock({ stateRoot: "/state", log });
  const pending = withLock("images", async () => "acquired");
  await jest.advanceTimersByTimeAsync(1);
  await expect(pending).resolves.toBe("acquired");
  expect(kill).toHaveBeenCalledWith(7, 0);
  expect(log).toHaveBeenCalledWith("images lock waiting", "pid=7");
});

test.each(["ESRCH", "ENOENT"])(
  "removes a lock with an unavailable owner (%s)",
  async (ownerCode) => {
    mkdirResults = [errorWithCode("EEXIST"), undefined];
    const ownerError = errorWithCode(ownerCode);
    readResult = ownerCode === "ENOENT" ? ownerError : '{"pid":9}';
    jest.spyOn(process, "kill").mockImplementation(() => {
      throw ownerError;
    });
    const withLock = createLocalStageLock({ stateRoot: "/state", log: jest.fn() });
    await expect(withLock("stale", async () => "recovered")).resolves.toBe("recovered");
    expect(fs.rm).toHaveBeenCalledWith("/state/local-stale.lock", {
      recursive: true,
      force: true,
    });
  },
);

test("removes malformed stale locks but preserves recent malformed locks", async () => {
  mkdirResults = [errorWithCode("EEXIST"), undefined];
  readResult = "{";
  const kill = jest.spyOn(process, "kill").mockImplementation(() => true);
  const withLock = createLocalStageLock({ stateRoot: "/state", log: jest.fn() });
  await expect(withLock("stale-json", async () => "recovered")).resolves.toBe("recovered");
  expect(kill).not.toHaveBeenCalled();

  reset();
  mkdirResults = [errorWithCode("EEXIST")];
  readResult = "{";
  statResult = { mtimeMs: Date.now() };
  await expect(
    createLocalStageLock({ stateRoot: "/state", log: jest.fn() })("recent-json", async () => {}),
  ).rejects.toThrow(SyntaxError);
});

test("propagates lock inspection and creation errors", async () => {
  mkdirResults = [errorWithCode("EEXIST")];
  readResult = errorWithCode("EACCES");
  await expect(
    createLocalStageLock({ stateRoot: "/state", log: jest.fn() })("denied", async () => {}),
  ).rejects.toMatchObject({ code: "EACCES" });

  reset();
  mkdirResults = [errorWithCode("EPERM")];
  await expect(
    createLocalStageLock({ stateRoot: "/state", log: jest.fn() })("blocked", async () => {}),
  ).rejects.toMatchObject({ code: "EPERM" });
});
