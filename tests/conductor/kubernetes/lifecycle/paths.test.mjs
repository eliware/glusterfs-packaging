import { expect, test } from "@jest/globals";
import createSmokeCandidatePath from "../../../../src/conductor/kubernetes/lifecycle/paths.mjs";

test("builds an isolated path from all smoke identity fields", () => {
  expect(
    createSmokeCandidatePath({
      workspaceRoot: "/work",
      runId: "12345",
      identity: {
        laneId: "rpm-stable",
        requestId: "1234",
        attempt: 2,
        target: "centos-stream-10",
        stage: "smoke-3",
      },
    }),
  ).toBe("/work/isolated-smoke/12345/rpm-stable/1234/2/centos-stream-10/smoke-3");
});

test("rejects traversal before the conductor can create or remove a candidate", () => {
  const identity = { laneId: "..", requestId: "2", target: "debian", stage: "smoke-1" };
  expect(() => createSmokeCandidatePath({ workspaceRoot: "/work", runId: "1", identity })).toThrow(
    "safe characters",
  );
});
