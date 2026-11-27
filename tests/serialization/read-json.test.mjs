import { test, expect, jest } from "@jest/globals";

const fs = { readFile: jest.fn(async () => '{"value":7}') };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: readJson } = await import("../../src/serialization/read-json.mjs");

test("reads and parses JSON with the file name as its default label", async () => {
  await expect(readJson("/state.json")).resolves.toEqual({ value: 7 });
  expect(fs.readFile).toHaveBeenCalledWith("/state.json", "utf8");
});

test("passes an explicit label to JSON parsing", async () => {
  fs.readFile.mockResolvedValueOnce("{");
  await expect(readJson("/broken.json", "release state")).rejects.toThrow("release state:");
});
