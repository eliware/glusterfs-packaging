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
  ...overrides,
});

test("creates a lock and writes its process owner", async () => {
  const input = setup();
  await acquireRunLock(input);
  expect(input.writeFile).toHaveBeenCalledWith(
    path.join("/state/lock", "owner.json"),
    expect.stringContaining('"pid":1'),
  );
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
