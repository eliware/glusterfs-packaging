import { expect, test } from "@jest/globals";
import createSmokeCandidatePath from "../../../../src/conductor/kubernetes/lifecycle/paths.mjs";

test("builds an isolated path from all smoke identity fields", () => {
  expect(
    createSmokeCandidatePath({
      workspaceRoot: "/work",
      runId: "run-1",
      identity: {
        laneId: "rpm-stable",
        requestId: "1234",
        attempt: 2,
        target: "centos-stream-10",
        stage: "smoke-3",
      },
    }),
  ).toBe("/work/isolated-smoke/run-1/rpm-stable/1234/2/centos-stream-10/smoke-3");
});
