import { expect, jest, test } from "@jest/globals";
import withImageWorkspace from "../../../src/local-image/pipeline/workspace.mjs";

test("sets the validation path and removes the temporary workspace", async () => {
  const execute = jest.fn(async () => {});
  const config = {};
  const action = jest.fn(async () => {});
  await withImageWorkspace(config, action, {
    tempDirectory: async () => "/tmp/work",
    execute,
  });
  expect(config.validationFile).toBe("/tmp/work/container-validation.json");
  expect(action).toHaveBeenCalled();
  expect(execute).toHaveBeenCalledWith("rm", ["-rf", "--", "/tmp/work"], { capture: true });
});

test("ignores workspace cleanup failures after the action", async () => {
  await expect(
    withImageWorkspace({}, async () => {}, {
      tempDirectory: async () => "/tmp/work",
      execute: async () => {
        throw new Error("cleanup failed");
      },
    }),
  ).resolves.toBeUndefined();
});
