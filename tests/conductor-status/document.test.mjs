import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/document.mjs";
import { default as createStatusDocument } from "../../src/conductor-status/document.mjs";

test("exports the status document builder through the public module", () =>
  expect(createStatusDocument).toBe(method));

import createStatusDocumentMoved from "../../src/conductor-status/document.mjs";
test("creates a normalized local status document", () => {
  expect(
    createStatusDocumentMoved({
      label: "lane",
      stage: "smoke-2",
      runId: "run-1",
      updated: "now",
      status: {
        state: "queued",
        percent: 0,
      },
    }),
  ).toEqual({
    label: "lane",
    sort_key: "lane:smoke-2",
    stage: "smoke-2",
    run_id: "run-1",
    updated: "now",
    state: "queued",
    percent: 0,
  });
});
