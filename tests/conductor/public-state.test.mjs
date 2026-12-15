import { expect, test } from "@jest/globals";
import createPublicState from "../../src/conductor/public-state.mjs";

test("removes local paths and error details from published state", () => {
  const state = {
    candidate: "/private/candidate",
    build: {
      candidate_dir: "/private/candidate",
      build_log: "/private/build.log",
      workspace_dir: "/private/work",
      version: "1",
    },
    pending: { candidate_run_id: "run1" },
    results: [
      {
        error: "failed at /private/path",
        log: "/private/log",
        provenance: "/metadata/provenance.json",
      },
      null,
      1,
    ],
  };
  expect(createPublicState(state)).toEqual({
    build: { version: "1" },
    pending: { candidate_run_id: "run1" },
    results: [
      {
        error: "The operation failed. See the local conductor logs.",
        provenance: "/metadata/provenance.json",
      },
      null,
      1,
    ],
  });
  expect(state.candidate).toBe("/private/candidate");
});
