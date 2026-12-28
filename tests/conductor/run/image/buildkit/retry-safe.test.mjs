import { expect, jest, test } from "@jest/globals";
import isImageBuildRetrySafe from "../../../../../src/conductor/run/image/buildkit/retry-safe.mjs";

const previous = { request_id: "1234567890123", attempt: 2 };

test("allows a retry when the prior attempt left no export or proof", async () => {
  const exists = jest.fn(async () => false);
  await expect(
    isImageBuildRetrySafe(previous, {
      workspaceRoot: "/work",
      runId: "run-1",
      lane: "debian-stable",
      exists,
    }),
  ).resolves.toBe(true);
  expect(exists).toHaveBeenCalledTimes(2);
});

test.each([0, 1])("requires recovery when prior artifact %s exists", async (presentCall) => {
  let calls = 0;
  await expect(
    isImageBuildRetrySafe(previous, {
      workspaceRoot: "/work",
      runId: "run-1",
      lane: "debian-stable",
      exists: async () => calls++ === presentCall,
    }),
  ).resolves.toBe(false);
});
