import { expect, test } from "@jest/globals";
import addProof from "../../../../src/conductor/kubernetes/lifecycle/smoke-result.mjs";
test("preserves the observed identity and existing checks", () => {
  const result = { run_id: "1", smoke_job_result: { run_id: "2", checks: { existing: true } } };
  const proof = { status: "passed" };
  expect(addProof(result, proof).smoke_job_result).toEqual({
    run_id: "2",
    checks: { existing: true, image_labels: proof },
  });
  expect(result.checks.image_labels).toBe(proof);
});
