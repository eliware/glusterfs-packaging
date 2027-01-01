import { expect, test } from "@jest/globals";
import finalize from "../../../../src/conductor/kubernetes/lifecycle/finalize.mjs";
test("returns observed proof and rejects failed checks", () => {
  const result = { validation: { checks: { core: { status: "failed" } } } };
  expect(() => finalize({ result })).toThrow("failed validation");
  expect(finalize({ result: { validation: { validation: {} } } }).validation).toEqual({});
});
