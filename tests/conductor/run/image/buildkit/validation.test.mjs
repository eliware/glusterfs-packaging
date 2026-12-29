import { expect, test } from "@jest/globals";
import validateImageSmoke from "../../../../../src/conductor/run/image/buildkit/validation.mjs";
import { CONTAINER_CHECKS } from "../../../../../src/validation-schema/checks.mjs";

const record = () => ({
  run_id: "run-1",
  smoke_job_result: {
    run_id: "run-1",
    lane: "debian-stable",
    request_id: "123",
    attempt: 1,
    distribution: "debian",
    stage: "smoke-3",
    source_commit: "a".repeat(40),
    candidate_digest: `sha256:${"b".repeat(64)}`,
    checks: {
      image_labels: {
        status: "passed",
        digest: `sha256:${"b".repeat(64)}`,
        fields: ["org.eliware.gluster.distribution"],
        values: { "org.eliware.gluster.distribution": "debian" },
      },
    },
  },
  checks: {
    ...Object.fromEntries(CONTAINER_CHECKS.map((name) => [name, { status: "passed" }])),
    image_labels: {
      status: "passed",
      digest: `sha256:${"b".repeat(64)}`,
      fields: ["org.eliware.gluster.distribution"],
      values: { "org.eliware.gluster.distribution": "debian" },
    },
  },
  distributions: [{ id: "debian-bookworm", container_core: { status: "passed" } }],
});
const input = (validation = record(), distribution = "debian") => ({
  validation,
  runId: "run-1",
  lane: { id: "debian-stable" },
  distribution,
  expectedLabels: { "org.eliware.gluster.distribution": distribution },
  identity: {
    run_id: "run-1",
    lane: "debian-stable",
    request_id: "123",
    attempt: 1,
    distribution: "debian",
    stage: "smoke-3",
    source_commit: "a".repeat(40),
    candidate_digest: `sha256:${"b".repeat(64)}`,
  },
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
  customTarget.smoke_job_result.distribution = "custom";
  customTarget.smoke_job_result.checks.image_labels.values["org.eliware.gluster.distribution"] =
    "custom";
  customTarget.checks.image_labels.values["org.eliware.gluster.distribution"] = "custom";
  const customInput = input(customTarget, "custom");
  customInput.identity.distribution = "custom";
  expect(validateImageSmoke(customInput).distributions[0].id).toBe("custom");
});

test("rejects image smoke without expected labels", () => {
  expect(() => validateImageSmoke({ ...input(), expectedLabels: undefined })).toThrow(
    "identity does not match",
  );
});

test.each([
  "run_id",
  "lane",
  "request_id",
  "attempt",
  "distribution",
  "stage",
  "source_commit",
  "candidate_digest",
])("rejects a conflicting observed %s", (field) => {
  const validation = record();
  validation.smoke_job_result[field] = field === "attempt" ? 2 : "wrong";
  expect(() => validateImageSmoke(input(validation))).toThrow("identity does not match");
});

test("rejects a missing observed smoke Job result", () => {
  const validation = record();
  delete validation.smoke_job_result;
  expect(() => validateImageSmoke(input(validation))).toThrow("identity does not match");
});

test("rejects image label evidence for a different digest", () => {
  const validation = record();
  validation.checks.image_labels.digest = `sha256:${"c".repeat(64)}`;
  expect(() => validateImageSmoke(input(validation))).toThrow("identity does not match");
});

test("rejects duplicate image label field names", () => {
  const validation = record();
  validation.checks.image_labels.fields = [
    "org.eliware.gluster.distribution",
    "org.eliware.gluster.distribution",
  ];
  validation.smoke_job_result.checks.image_labels.fields = [
    "org.eliware.gluster.distribution",
    "org.eliware.gluster.distribution",
  ];
  expect(() =>
    validateImageSmoke({
      ...input(validation),
      expectedLabels: {
        "org.eliware.gluster.distribution": "debian",
        "org.opencontainers.image.version": "27.0.0",
      },
    }),
  ).toThrow("identity does not match");
});

test("rejects a stored smoke identity that conflicts with the expected identity", () => {
  const validation = record();
  validation.smoke_identity = { ...input().identity, attempt: 2 };
  expect(() => validateImageSmoke(input(validation))).toThrow("identity does not match");
});

test("requires stored smoke identity when requested", () => {
  expect(() => validateImageSmoke({ ...input(), requireStoredIdentity: true })).toThrow(
    "identity does not match",
  );
});

test.each([
  ["request_id", undefined],
  ["request_id", "not-decimal"],
  ["attempt", 0],
  ["source_commit", undefined],
  ["source_commit", "short"],
  ["candidate_digest", undefined],
  ["candidate_digest", "sha256:bad"],
])("rejects an invalid expected identity type for %s", (field, value) => {
  const inputValue = input();
  inputValue.identity[field] = value;
  expect(() => validateImageSmoke(inputValue)).toThrow("identity does not match");
});
