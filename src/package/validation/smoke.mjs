import assert from "node:assert/strict";
import { hash } from "node:crypto";
import validate from "../../validation-schema/assert-record.mjs";

export default function verifySmoke(lane, result, validation) {
  validate(validation, { coreField: "package_core", label: "smoke-test" });
  const proof = result.build;
  assert.equal(result.smoke_stage, "smoke-test");
  assert.deepEqual(validation, result.validation);
  assert.equal(validation.lane, lane.id);
  assert.equal(validation.distribution, lane.distribution);
  assert.equal(validation.package_format, "rpm");
  assert.equal(validation.source_commit, lane.sourceCommit);
  assert.deepEqual(
    validation.distributions.map(({ id }) => id),
    ["centos-stream-10"],
  );
  assert.match(validation.run_id, /^\d+$/);
  assert.match(validation.request_id, /^\d+$/);
  assert(Number.isSafeInteger(validation.attempt) && validation.attempt > 0);
  assert.equal(validation.run_id, proof.inputs.job.run_id);
  assert.equal(validation.request_id, proof.request_id);
  assert.equal(validation.attempt, proof.attempt);
  assert.equal(
    validation.candidate_digest,
    "sha256:" + hash("sha256", JSON.stringify(proof.outputs)),
  );
}
