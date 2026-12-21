import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/filter.mjs";

test("exposes the filter status reports method", () => expect(typeof method).toBe("function"));

import filterDisplayedStatusReportsMoved from "../../src/conductor-status/filter.mjs";
test("status reports omit successful lanes but retain queued, active, and failed lanes", () => {
  expect(
    filterDisplayedStatusReportsMoved([
      {
        label: "done",
        state: "success",
      },
      {
        label: "waiting",
        state: "queued",
      },
      {
        label: "running",
        state: "in_progress",
      },
      {
        label: "failed",
        state: "failure",
      },
    ]),
  ).toEqual([
    {
      label: "waiting",
      state: "queued",
    },
    {
      label: "running",
      state: "in_progress",
    },
    {
      label: "failed",
      state: "failure",
    },
  ]);
});
