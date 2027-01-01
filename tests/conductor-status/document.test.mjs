import { test, expect } from "@jest/globals";
import createStatusDocumentMoved from "../../src/conductor-status/document.mjs";
test("creates a normalized local status document", () => {
  expect(
    createStatusDocumentMoved({
      label: "lane",
      stage: "smoke-test",
      runId: "run-1",
      updated: "now",
      status: {
        state: "queued",
        percent: 0,
      },
    }),
  ).toEqual({
    label: "lane",
    sort_key: "lane:smoke-test",
    stage: "smoke-test",
    run_id: "run-1",
    updated: "now",
    state: "queued",
    percent: 0,
  });
});
