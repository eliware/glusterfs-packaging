import { expect, test } from "@jest/globals";
import getExpectedImageLabels from "../../../../src/conductor/kubernetes/lifecycle/expected-labels.mjs";

test("reads expected labels only for Smoke-3", () => {
  expect(getExpectedImageLabels("smoke-2", {})).toEqual({});
  expect(
    getExpectedImageLabels("smoke-3", { CONDUCTOR_SMOKE_EXPECTED_LABELS: '{"revision":"a"}' }),
  ).toEqual({ revision: "a" });
});

test.each([undefined, "[]"])("rejects invalid Smoke-3 expected labels: %s", (labels) => {
  const environment = {};
  if (labels !== undefined) environment.CONDUCTOR_SMOKE_EXPECTED_LABELS = labels;
  expect(() => getExpectedImageLabels("smoke-3", environment)).toThrow(
    labels === undefined ? "labels are required" : "must be an object",
  );
});
