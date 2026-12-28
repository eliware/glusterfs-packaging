import { jest, test, expect } from "@jest/globals";
import { assertScriptParses } from "../../test-fixtures/script-test.mjs";

const calls = [];
jest.unstable_mockModule("../../src/local-image/smoke/run.mjs", () => ({
  default: async (config) => calls.push(["run", config]),
}));
jest.unstable_mockModule("../../src/local-image/labels.mjs", () => ({
  default: async (config) => calls.push(["labels", config]),
}));
const { default: smokeTestLocalImage } = await import("../../src/local-image/smoke.mjs");

test("local-image-smoke.mjs parses without executing runtime side effects", async () => {
  await assertScriptParses("src/local-image/smoke.mjs");
});

test("runs the image smoke check before verifying labels", async () => {
  const config = { image: "example:latest" };
  await smokeTestLocalImage(config);
  expect(calls).toEqual([
    ["run", config],
    ["labels", config],
  ]);
});
