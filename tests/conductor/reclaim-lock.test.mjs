import { expect, jest, test } from "@jest/globals";
import reclaimLock from "../../src/conductor/reclaim-lock.mjs";

test("handles competing recovery and propagates filesystem errors", async () => {
  const error = Object.assign(new Error(), { code: "EEXIST" });
  const input = {
    lockDir: "/lock",
    mkdir: jest.fn(async () => {}),
    rm: jest.fn(async () => {}),
    isStale: async () => true,
  };
  await expect(reclaimLock(input)).resolves.toBe(true);
  input.mkdir.mockRejectedValueOnce(error);
  await expect(reclaimLock(input)).resolves.toBe(false);
  input.mkdir.mockRejectedValueOnce(new Error("denied"));
  await expect(reclaimLock(input)).rejects.toThrow("denied");
  await expect(reclaimLock({ ...input, isStale: async () => false })).resolves.toBe(false);
});
