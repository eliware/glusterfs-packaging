import { test, expect, jest } from "@jest/globals";
import path from "node:path";
import acquireRunLock from "../../src/conductor/acquire-run-lock.mjs";

const setup = (overrides = {}) => ({
  lockDir: "/state/lock",
  mkdir: jest.fn(async () => {}),
  readFile: async () => '{"pid":7}',
  writeFile: jest.fn(async () => {}),
  rm: jest.fn(async () => {}),
  parseJson: JSON.parse,
  stringifyJson: JSON.stringify,
  isoTimestamp: () => "2026-01-01T00:00:00.000Z",
  pid: 1,
  kill: jest.fn(),
  identify: async () => null,
  ...overrides,
});

test("reclaims a lock when its PID belongs to a different process", async () => {
  const input = setup({
    mkdir: jest
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error(), { code: "EEXIST" }))
      .mockResolvedValue(undefined),
    readFile: async () => '{"pid":7,"identity":"old"}',
    identify: async () => "new",
  });
  await acquireRunLock(input);
  expect(input.rm).toHaveBeenCalledWith(input.lockDir, { recursive: true, force: true });
  expect(input.writeFile).toHaveBeenCalledWith(
    expect.any(String),
    expect.stringContaining('"identity":"new"'),
  );
});

test("creates a lock and writes its process owner", async () => {
  const input = setup();
  delete input.identify;
  await acquireRunLock(input);
  expect(input.writeFile).toHaveBeenCalledWith(
    path.join("/state/lock", "owner.json"),
    expect.stringContaining('"pid":1'),
  );
});

test("removes the new lock if writing its owner fails", async () => {
  const error = Object.assign(new Error("disk full"), { code: "ENOSPC" });
  const input = setup({
    writeFile: async () => {
      throw error;
    },
  });
  await expect(acquireRunLock(input)).rejects.toBe(error);
  expect(input.rm).toHaveBeenCalledWith(input.lockDir, { recursive: true, force: true });
});

test("rejects an active owner", async () => {
  await expect(
    acquireRunLock(
      setup({
        mkdir: async () => {
          throw Object.assign(new Error("exists"), { code: "EEXIST" });
        },
      }),
    ),
  ).rejects.toThrow("already active");
});

test("removes a stale lock and creates a new owner", async () => {
  const mkdir = jest
    .fn()
    .mockRejectedValueOnce(Object.assign(new Error("exists"), { code: "EEXIST" }))
    .mockResolvedValueOnce(undefined);
  const input = setup({
    mkdir,
    kill: () => {
      throw Object.assign(new Error("gone"), { code: "ESRCH" });
    },
  });
  await acquireRunLock(input);
  expect(input.rm).toHaveBeenCalledWith("/state/lock", { recursive: true, force: true });
  expect(input.writeFile).toHaveBeenCalled();
});

test("reports unexpected lock owner failures", async () => {
  await expect(
    acquireRunLock(
      setup({
        mkdir: async () => {
          throw Object.assign(new Error("exists"), { code: "EEXIST" });
        },
        readFile: async () => {
          throw Object.assign(new Error("denied"), { code: "EACCES" });
        },
      }),
    ),
  ).rejects.toMatchObject({ code: "EACCES" });
});

test("rethrows lock creation failures", async () => {
  const error = Object.assign(new Error("permission denied"), { code: "EACCES" });
  await expect(
    acquireRunLock(
      setup({
        mkdir: async () => {
          throw error;
        },
      }),
    ),
  ).rejects.toBe(error);
});

test("does not remove a lock while its owner file is being created", async () => {
  const input = setup({
    mkdir: async () => {
      throw Object.assign(new Error(), { code: "EEXIST" });
    },
    readFile: async () => {
      throw Object.assign(new Error(), { code: "ENOENT" });
    },
  });
  await expect(acquireRunLock(input)).rejects.toThrow("being initialized");
  expect(input.rm).not.toHaveBeenCalled();
});

test("rechecks the owner before removing a stale lock", async () => {
  const exists = Object.assign(new Error(), { code: "EEXIST" });
  const gone = Object.assign(new Error(), { code: "ESRCH" });
  const input = setup({
    mkdir: jest.fn().mockRejectedValueOnce(exists).mockResolvedValueOnce(undefined),
    kill: jest.fn().mockImplementationOnce(() => {
      throw gone;
    }),
  });
  await expect(acquireRunLock(input)).rejects.toThrow("already active");
  expect(input.rm).toHaveBeenCalledWith("/state/lock.reclaim", { recursive: true, force: true });
  expect(input.rm).not.toHaveBeenCalledWith("/state/lock", expect.any(Object));
});

test("propagates errors during lock recovery", async () => {
  const exists = Object.assign(new Error(), { code: "EEXIST" });
  const gone = Object.assign(new Error(), { code: "ESRCH" });
  const denied = Object.assign(new Error(), { code: "EACCES" });
  const input = setup({
    mkdir: jest.fn().mockRejectedValueOnce(exists).mockResolvedValueOnce(undefined),
    kill: jest
      .fn()
      .mockImplementationOnce(() => {
        throw gone;
      })
      .mockImplementationOnce(() => {
        throw denied;
      }),
  });
  await expect(acquireRunLock(input)).rejects.toBe(denied);
  expect(input.rm).toHaveBeenCalled();
});
