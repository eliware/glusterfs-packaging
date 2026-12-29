import assertValidationRecord from "../../../../validation-schema/assert-record.mjs";

const distributionIds = {
  "centos-stream": "centos-stream-10",
  rocky: "rocky-10",
  alma: "almalinux-10",
  oracle: "oracle-linux-10",
  debian: "debian-bookworm",
  ubuntu: "ubuntu-noble",
};

export default function validateImageSmoke({
  validation,
  runId,
  lane,
  distribution,
  identity,
  expectedLabels,
  requireStoredIdentity = false,
}) {
  assertValidationRecord(validation, {
    coreField: "container_core",
    label: `${lane.id}/${distribution} Smoke-3`,
  });
  if (
    validation.run_id !== runId ||
    validation.distributions?.length !== 1 ||
    validation.distributions[0]?.id !== (distributionIds[distribution] || distribution)
  )
    throw new Error(`${lane.id}/${distribution} Smoke-3 validation does not match its target`);
  const observed = validation.smoke_job_result;
  const expected = {
    run_id: identity.run_id,
    lane: identity.lane,
    request_id: identity.request_id,
    attempt: identity.attempt,
    distribution: identity.distribution,
    stage: identity.stage,
    source_commit: identity.source_commit,
    candidate_digest: identity.candidate_digest,
  };
  const labelNames = Object.keys(expectedLabels || {});
  const labelsMatch = (proof) =>
    labelNames.length > 0 &&
    proof?.status === "passed" &&
    proof.digest === expected.candidate_digest &&
    Array.isArray(proof.fields) &&
    proof.fields.length === labelNames.length &&
    new Set(proof.fields).size === labelNames.length &&
    proof.values &&
    typeof proof.values === "object" &&
    !Array.isArray(proof.values) &&
    Object.keys(proof.values).length === labelNames.length &&
    labelNames.every(
      (name) => proof.fields.includes(name) && proof.values[name] === expectedLabels[name],
    );
  const validExpectedIdentity =
    typeof runId === "string" &&
    runId.trim() !== "" &&
    typeof identity.run_id === "string" &&
    identity.run_id === runId &&
    typeof identity.lane === "string" &&
    identity.lane === lane.id &&
    /^\d+$/.test(identity.request_id || "") &&
    Number.isSafeInteger(identity.attempt) &&
    identity.attempt > 0 &&
    typeof identity.distribution === "string" &&
    identity.distribution === distribution &&
    identity.stage === "smoke-3" &&
    /^[a-f0-9]{40}$/i.test(identity.source_commit || "") &&
    /^sha256:[a-f0-9]{64}$/.test(identity.candidate_digest || "");
  if (
    !validExpectedIdentity ||
    !observed ||
    Object.entries(expected).some(([field, value]) => observed[field] !== value) ||
    !labelsMatch(observed.checks?.image_labels) ||
    (requireStoredIdentity && !validation.smoke_identity) ||
    (validation.smoke_identity &&
      Object.entries(expected).some(
        ([field, value]) => validation.smoke_identity[field] !== value,
      )) ||
    validation.run_id !== expected.run_id ||
    validation.distributions?.length !== 1 ||
    validation.distributions[0]?.id !== (distributionIds[distribution] || distribution) ||
    !labelsMatch(validation.checks.image_labels)
  )
    throw new Error(
      `${lane.id}/${distribution} Smoke-3 validation identity does not match its request`,
    );
  validation.smoke_identity = { ...expected };
  return validation;
}
