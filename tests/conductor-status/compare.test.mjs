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
