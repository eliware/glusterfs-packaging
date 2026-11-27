import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/compare.mjs";

test("compares sort keys when both reports provide them", () => {
  expect(method({ sort_key: "a" }, { sort_key: "b" })).toBeLessThan(0);
});

test("falls back to labels when sort keys are missing or empty", () => {
  expect(method({ label: "alpha" }, { sort_key: "", label: "beta" })).toBeLessThan(0);
  expect(method({}, {})).toBe(0);
});
