import { test, expect, jest } from "@jest/globals";

const fs = { access: jest.fn(async () => {}) };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: exists } = await import("../../src/lib/exists.mjs");

test("returns true when the path can be accessed", async () => {
  await expect(exists("/state/catalog.json")).resolves.toBe(true);
  expect(fs.access).toHaveBeenCalledWith("/state/catalog.json");
});

test("returns false when the path cannot be accessed", async () => {
  fs.access.mockRejectedValueOnce(new Error("missing"));
  await expect(exists("/state/missing.json")).resolves.toBe(false);
});
