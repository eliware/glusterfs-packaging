import { test, expect, jest } from "@jest/globals";

const fs = { copyFile: jest.fn(async () => {}) };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: copy } = await import("../../src/lib/copy.mjs");

test("copies a file to the requested destination", async () => {
  await expect(copy("/source/package.rpm", "/target/package.rpm")).resolves.toBeUndefined();
  expect(fs.copyFile).toHaveBeenCalledWith("/source/package.rpm", "/target/package.rpm");
});
