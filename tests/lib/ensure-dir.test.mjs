import { test, expect, jest } from "@jest/globals";

const fs = { mkdir: jest.fn(async () => {}) };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: ensureDir } = await import("../../src/lib/ensure-dir.mjs");

test("creates a directory recursively and returns its path", async () => {
  await expect(ensureDir("/state/cache")).resolves.toBe("/state/cache");
  expect(fs.mkdir).toHaveBeenCalledWith("/state/cache", { recursive: true });
});
