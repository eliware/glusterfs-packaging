import { test, expect, jest } from "@jest/globals";

const run = jest.fn(async () => {});
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({ default: run }));
const { default: commandExists } = await import("../../src/lib/command-exists.mjs");

test("returns true when the command lookup succeeds", async () => {
  await expect(commandExists("rpmbuild")).resolves.toBe(true);
  expect(run).toHaveBeenCalledWith("which", ["rpmbuild"], { capture: true });
});

test("returns false when the command lookup fails", async () => {
  run.mockRejectedValueOnce(new Error("not installed"));
  await expect(commandExists("rpmbuild")).resolves.toBe(false);
});
