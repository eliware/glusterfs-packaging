import { test, expect, jest } from "@jest/globals";

const fs = { writeFile: jest.fn(async () => {}) };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: writeJson } = await import("../../src/serialization/write-json.mjs");

test("writes formatted JSON with default formatting", async () => {
  await writeJson("/state.json", { value: 7 });
  expect(fs.writeFile).toHaveBeenCalledWith("/state.json", '{\n  "value": 7\n}\n');
});

test("passes formatting options to the JSON serializer", async () => {
  await writeJson("/state.json", { value: 7 }, { pretty: false });
  expect(fs.writeFile).toHaveBeenLastCalledWith("/state.json", '{"value":7}\n');
});
