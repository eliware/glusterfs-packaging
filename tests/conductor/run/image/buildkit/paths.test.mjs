import { expect, test } from "@jest/globals";
import createImageBuildPaths from "../../../../../src/conductor/run/image/buildkit/paths.mjs";

test("isolates exported image data by request and attempt", () => {
  expect(
    createImageBuildPaths({
      workspaceRoot: "/work",
      runId: "run-1",
      lane: "debian-stable",
      requestId: "1234567890123",
      attempt: 2,
    }),
  ).toEqual({
    output: "/work/run-1/debian-stable/image/exports/1234567890123-2.oci.tar",
    contextRoot: "/work/run-1/debian-stable/image/contexts/1234567890123/2",
    proofDirectory: "/work/run-1/debian-stable/image/proofs/1234567890123/2",
  });
});
