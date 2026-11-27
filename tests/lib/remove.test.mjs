import { test, expect, jest } from "@jest/globals";

const fs = { rm: jest.fn(async () => {}) };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: remove } = await import("../../src/lib/remove.mjs");

test("removes files or directories recursively and ignores missing targets", async () => {
  await expect(remove("/state/old-run")).resolves.toBeUndefined();
  expect(fs.rm).toHaveBeenCalledWith("/state/old-run", { recursive: true, force: true });
});
