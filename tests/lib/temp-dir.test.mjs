import { test, expect, jest } from "@jest/globals";

const fs = { mkdtemp: jest.fn(async (prefix) => `${prefix}run-1`) };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: tempDir } = await import("../../src/lib/temp-dir.mjs");

test("creates a temporary directory with the default prefix", async () => {
  await expect(tempDir()).resolves.toMatch(/gluster-packaging-run-1$/);
  expect(fs.mkdtemp).toHaveBeenCalledWith(expect.stringContaining("gluster-packaging-"));
});

test("uses a caller-provided temporary directory prefix", async () => {
  await tempDir("build-");
  expect(fs.mkdtemp).toHaveBeenLastCalledWith(expect.stringContaining("build-"));
});
