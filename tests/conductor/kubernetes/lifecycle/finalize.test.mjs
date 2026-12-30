import { expect, test } from "@jest/globals";
import finalize from "../../../../src/conductor/kubernetes/lifecycle/finalize.mjs";
test("rejects failed checks before recording label proof", () => {
  const result = { validation: { checks: { core: { status: "failed" } } } };
  expect(() => finalize({ result, smokeStage: "smoke-3" })).toThrow("failed validation");
  expect(result.validation.checks.image_labels).toBeUndefined();
});
