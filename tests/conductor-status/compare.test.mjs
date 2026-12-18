import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/compare.mjs";

test("compares sort keys when both reports provide them", () => {
  expect(method({ sort_key: "a" }, { sort_key: "b" })).toBeLessThan(0);
});

test("falls back to labels when sort keys are missing or empty", () => {
  expect(method({ label: "alpha" }, { sort_key: "", label: "beta" })).toBeLessThan(0);
  expect(method({}, {})).toBe(0);
});

import {
  test as m_src_conductor_status_mjs_test,
  expect as m_src_conductor_status_mjs_expect,
} from "@jest/globals";
import { default as m_src_conductor_status_mjs_compareStatusReports } from "../../src/conductor-status/compare.mjs";
import { default as m_src_conductor_status_mjs_createStatusDocument } from "../../src/conductor-status/document.mjs";
import { default as m_src_conductor_status_mjs_filterDisplayedStatusReports } from "../../src/conductor-status/filter.mjs";
import { default as m_src_conductor_status_mjs_formatStatusLine } from "../../src/conductor-status/line.mjs";
import { default as m_src_conductor_status_mjs_formatStatusProgress } from "../../src/conductor-status/progress.mjs";
m_src_conductor_status_mjs_test("sorts status reports deterministically", () => {
  m_src_conductor_status_mjs_expect(
    [
      {
        sort_key: "z",
      },
      {
        sort_key: "a",
      },
      {
        sort_key: "m",
      },
    ].sort(m_src_conductor_status_mjs_compareStatusReports),
  ).toEqual([
    {
      sort_key: "a",
    },
    {
      sort_key: "m",
    },
    {
      sort_key: "z",
    },
  ]);
});
m_src_conductor_status_mjs_test(
  "status reports omit successful lanes but retain queued, active, and failed lanes",
  () => {
    m_src_conductor_status_mjs_expect(
      m_src_conductor_status_mjs_filterDisplayedStatusReports([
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
  },
);
m_src_conductor_status_mjs_test("formats build status progress and complete status lines", () => {
  const report = {
    state: "in_progress",
    stage: "package-build",
    percent: 42,
    eta: "3m",
    log: "120/8533",
    run_id: "run-1",
    label: "epel10-stable",
  };
  m_src_conductor_status_mjs_expect(m_src_conductor_status_mjs_formatStatusProgress(report)).toBe(
    "42% eta=3m log=120/8533",
  );
  m_src_conductor_status_mjs_expect(m_src_conductor_status_mjs_formatStatusLine(report)).toBe(
    "in_progress stage=package-build 42% eta=3m log=120/8533 run=run-1 lane=epel10-stable",
  );
  m_src_conductor_status_mjs_expect(
    m_src_conductor_status_mjs_formatStatusProgress({
      image_log: "12/40",
    }),
  ).toBe("image-log=12/40");
  m_src_conductor_status_mjs_expect(m_src_conductor_status_mjs_formatStatusProgress({})).toBe(
    "0% eta=pending log=0/0",
  );
});
m_src_conductor_status_mjs_test("creates a normalized local status document", () => {
  m_src_conductor_status_mjs_expect(
    m_src_conductor_status_mjs_createStatusDocument({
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
