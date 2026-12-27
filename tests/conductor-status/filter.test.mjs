import { test, expect } from "@jest/globals";
import filterDisplayedStatusReports from "../../src/conductor-status/filter.mjs";
test("status reports omit successful lanes but retain queued, active, and failed lanes", () => {
  expect(
    filterDisplayedStatusReports([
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
