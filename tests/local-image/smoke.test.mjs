import { jest, test, expect } from "@jest/globals";
import { assertScriptParses } from "../../test-fixtures/script-test.mjs";

const calls = [];
jest.unstable_mockModule("../../src/local-image/labels.mjs", () => ({
  default: async (config) => calls.push(["labels", config]),
}));
const { default: smokeTestLocalImage } = await import("../../src/local-image/smoke.mjs");

test("local-image-smoke.mjs parses without executing runtime side effects", async () => {
  await assertScriptParses("src/local-image/smoke.mjs");
});

test("runs the image smoke check before verifying labels", async () => {
  calls.length = 0;
  const config = {
    repoRoot: "/repo",
    loggedRun: async () => calls.push(["run", config]),
    image: "example:latest",
  };
  await smokeTestLocalImage(config);
  expect(calls).toEqual([
    ["run", config],
    ["labels", config],
  ]);
});
test("a smoke-test failure stops before label verification or publication", async () => {
  calls.length = 0;
  const config = {
    packageFormat: "deb",
    repoRoot: "/repo",
    image: "ghcr.io/eliware/ubuntu24-gluster:11.2",
    distribution: "ubuntu",
    runtime: "docker",
    validationFile: "/tmp/validation.json",
    conductorRunId: "run-failure-1",
    loggedRun: async (command, args) => {
      calls.push(["run", command, args]);
      throw new Error("simulated smoke failure");
    },
    loggedInteractive: async (command, args) => calls.push(["interactive", command, args]),
  };
  await expect(smokeTestLocalImage(config)).rejects.toThrow("simulated smoke failure");
  expect(calls).toHaveLength(1);
  expect(calls[0][1]).toBe("node");
  expect(calls[0][2][0].replaceAll("\\", "/")).toBe("/repo/bin/container-smoke-deb.mjs");
});
