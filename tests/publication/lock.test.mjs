import { afterEach, beforeEach, test, expect, jest } from "@jest/globals";

let lockContents;
let opens = [];
let staleAfter = 1000;
const fs = {
  mkdir: jest.fn(async () => {}),
  open: jest.fn(async () => {
    const result = opens.shift();
    if (result instanceof Error) throw result;
    if (lockContents !== undefined)
      throw Object.assign(new Error("already exists"), { code: "EEXIST" });
    return {
      writeFile: jest.fn(async (contents) => {
        lockContents = contents;
      }),
      close: jest.fn(async () => {}),
    };
  }),
  readFile: jest.fn(async () => {
    if (lockContents === undefined) throw Object.assign(new Error("missing"), { code: "ENOENT" });
    return lockContents;
  }),
  rm: jest.fn(async (file) => {
    if (file.endsWith("publication.lock")) lockContents = undefined;
  }),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
jest.unstable_mockModule("node:crypto", () => ({ randomUUID: () => "lock-id" }));
jest.unstable_mockModule("node:os", () => ({ default: { hostname: () => "test-host" } }));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: (_name, fallback) => String(staleAfter ?? fallback),
  }))()["env"],
}));
const { default: acquirePublicationLock } = await import("../../src/publication/lock.mjs");

const errorWithCode = (code) => Object.assign(new Error(code), { code });
const record = (overrides = {}) => ({
  id: "old-lock",
  pid: 18,
  host: "other-host",
  started: new Date(Date.now() - 60_000).toISOString(),
  ...overrides,
});

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
  lockContents = undefined;
  opens = [];
  staleAfter = 1000;
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("removes an incomplete lock when its owner cannot be written", async () => {
  const failure = Object.assign(new Error("disk full"), { code: "ENOSPC" });
  const close = jest.fn(async () => {});
  fs.open.mockImplementationOnce(async () => ({
    writeFile: async () => {
      throw failure;
    },
    close,
  }));
  await expect(acquirePublicationLock("/publish")).rejects.toBe(failure);
  expect(close).toHaveBeenCalled();
  expect(fs.rm).toHaveBeenCalledWith(expect.stringMatching(/publication\.lock$/), { force: true });
});

test("creates and releases a publication lock once", async () => {
  const release = await acquirePublicationLock("/publish");
  expect(fs.mkdir).toHaveBeenCalledWith(expect.stringMatching(/metadata$/), { recursive: true });
  expect(JSON.parse(lockContents)).toMatchObject({
    id: "lock-id",
    pid: process.pid,
    host: "test-host",
  });
  await release();
  await release();
  expect(fs.rm).toHaveBeenCalledTimes(1);
  expect(lockContents).toBeUndefined();
});

test("rejects a lock held by a live local process", async () => {
  lockContents = JSON.stringify(record({ host: "test-host", started: new Date().toISOString() }));
  const kill = jest.spyOn(process, "kill").mockImplementation(() => true);
  await expect(acquirePublicationLock("/publish")).rejects.toThrow(
    "publication is locked by test-host:18",
  );
  expect(kill).toHaveBeenCalledWith(18, 0);
});

test("removes an expired lock owned by a stopped local process", async () => {
  lockContents = JSON.stringify(record({ host: "test-host" }));
  opens = [errorWithCode("EEXIST")];
  jest.spyOn(process, "kill").mockImplementation(() => {
    throw errorWithCode("ESRCH");
  });
  const release = await acquirePublicationLock("/publish");
  expect(fs.rm).toHaveBeenCalledWith(expect.stringMatching(/publication\.lock$/), { force: true });
  expect(JSON.parse(lockContents).id).toBe("lock-id");
  await release();
});

test("removes a stale foreign lock and retries acquisition", async () => {
  lockContents = JSON.stringify(record());
  opens = [errorWithCode("EEXIST")];
  const release = await acquirePublicationLock("/publish");
  expect(fs.rm).toHaveBeenCalledWith(expect.stringMatching(/publication\.lock$/), { force: true });
  expect(JSON.parse(lockContents).id).toBe("lock-id");
  await release();
});

test("preserves a replacement lock during stale lock recovery", async () => {
  const stale = record();
  lockContents = JSON.stringify(stale);
  opens = [errorWithCode("EEXIST")];
  fs.readFile
    .mockResolvedValueOnce(JSON.stringify(stale))
    .mockResolvedValueOnce(JSON.stringify(record({ id: "replacement" })));
  await expect(acquirePublicationLock("/publish")).rejects.toThrow("publication is locked");
  expect(fs.rm).not.toHaveBeenCalledWith(expect.stringMatching(/publication\.lock$/), {
    force: true,
  });
  expect(fs.rm).toHaveBeenCalledWith(expect.stringMatching(/publication\.lock\.reclaim$/), {
    recursive: true,
    force: true,
  });
});

test.each(["EEXIST", "EACCES"])("handles reclaim guard failure %s", async (code) => {
  lockContents = JSON.stringify(record());
  opens = [errorWithCode("EEXIST")];
  const failure = errorWithCode(code);
  fs.mkdir.mockResolvedValueOnce(undefined).mockRejectedValueOnce(failure);
  const operation = acquirePublicationLock("/publish");
  if (code === "EEXIST") await expect(operation).rejects.toThrow("publication is locked");
  else await expect(operation).rejects.toBe(failure);
  expect(fs.rm).not.toHaveBeenCalled();
});

test.each(["invalid-json", "missing-file"])(
  "rejects an unreadable existing lock record: %s",
  async (kind) => {
    opens = [errorWithCode("EEXIST")];
    if (kind === "invalid-json") lockContents = "{";
    else fs.readFile.mockRejectedValueOnce(errorWithCode("EACCES"));
    await expect(acquirePublicationLock("/publish")).rejects.toThrow("publication is locked");
  },
);

test("rejects a non-stale foreign lock and a failed retry", async () => {
  lockContents = JSON.stringify(record({ started: new Date().toISOString() }));
  opens = [errorWithCode("EEXIST")];
  await expect(acquirePublicationLock("/publish")).rejects.toThrow("publication is locked");

  lockContents = JSON.stringify(record());
  opens = [errorWithCode("EEXIST"), errorWithCode("EACCES")];
  await expect(acquirePublicationLock("/publish")).rejects.toMatchObject({ code: "EACCES" });
});

test("keeps a lock that another process acquired before release", async () => {
  const release = await acquirePublicationLock("/publish");
  lockContents = JSON.stringify(record({ id: "replacement" }));
  await release();
  expect(fs.rm).not.toHaveBeenCalled();
});

test("ignores missing lock files during release", async () => {
  const release = await acquirePublicationLock("/publish");
  fs.readFile.mockRejectedValueOnce(errorWithCode("ENOENT"));
  await expect(release()).resolves.toBeUndefined();
  expect(fs.rm).not.toHaveBeenCalled();
});
