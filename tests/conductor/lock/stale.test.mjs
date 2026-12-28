import { expect, jest, test } from "@jest/globals";
import isRunLockStale from "../../../src/conductor/lock/stale.mjs";

const input = (overrides = {}) => ({
  ownerFile: "/lock/owner.json",
  readFile: async () => "owner",
  parseJson: () => ({ pid: 10, identity: "old" }),
  kill: jest.fn(),
  identify: async () => "old",
  ...overrides,
});

test("detects a live process with a changed identity", async () => {
  await expect(isRunLockStale(input({ identify: async () => "new" }))).resolves.toBe(true);
});

test("keeps matching owners active and treats a missing process as stale", async () => {
  await expect(isRunLockStale(input())).resolves.toBe(false);
  const missing = Object.assign(new Error("gone"), { code: "ESRCH" });
  await expect(
    isRunLockStale(
      input({
        kill: () => {
          throw missing;
        },
      }),
    ),
  ).resolves.toBe(true);
});

test("rejects a lock that is still initializing and propagates other errors", async () => {
  await expect(
    isRunLockStale(
      input({
        readFile: async () => {
          throw Object.assign(new Error(), { code: "ENOENT" });
        },
      }),
    ),
  ).rejects.toThrow("being initialized");
  await expect(
    isRunLockStale(
      input({
        readFile: async () => {
          throw new Error("read failed");
        },
      }),
    ),
  ).rejects.toThrow("read failed");
});
