import { expect, test } from "@jest/globals";
import validateImageSmoke from "../../../../../src/conductor/run/image/buildkit/validation.mjs";
import { CONTAINER_CHECKS } from "../../../../../src/validation-schema/checks.mjs";

const record = () => ({
  run_id: "run-1",
  checks: Object.fromEntries(CONTAINER_CHECKS.map((name) => [name, { status: "passed" }])),
  distributions: [{ id: "debian-bookworm", container_core: { status: "passed" } }],
});
const input = (validation = record(), distribution = "debian") => ({
  validation,
  runId: "run-1",
  lane: { id: "debian-stable" },
  distribution,
  identity: { run_id: "run-1", request_id: "123", attempt: 1 },
});

test("accepts only successful Smoke-3 validation for the requested target", () => {
  expect(validateImageSmoke(input()).smoke_identity).toEqual(input().identity);
});

test("rejects failed validation and validation for another run or target", () => {
  const failed = record();
  failed.checks.install.status = "failed";
  expect(() => validateImageSmoke(input(failed))).toThrow("validation check failed");
  const wrongRun = record();
  wrongRun.run_id = "another-run";
  expect(() => validateImageSmoke(input(wrongRun))).toThrow("does not match its target");
  const wrongTarget = record();
  wrongTarget.distributions[0].id = "ubuntu-noble";
  expect(() => validateImageSmoke(input(wrongTarget))).toThrow("does not match its target");
  const missingDistributions = record();
  missingDistributions.distributions = undefined;
  expect(() => validateImageSmoke(input(missingDistributions))).toThrow("no distribution results");
  const extraDistributions = record();
  extraDistributions.distributions.push({
    id: "debian-bookworm",
    container_core: { status: "passed" },
  });
  expect(() => validateImageSmoke(input(extraDistributions))).toThrow("does not match its target");
  const customTarget = record();
  customTarget.distributions[0].id = "custom";
  expect(validateImageSmoke(input(customTarget, "custom")).distributions[0].id).toBe("custom");
});
