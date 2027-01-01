import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import createProof from "../../conductor/run/package/local/proof.mjs";
import createPaths from "../../conductor/package/paths.mjs";
import validate from "../../validation-schema/assert-record.mjs";

export default function checkIdentity({ json, files, mode, candidate, pending }) {
  const result = json("result.json");
  const proof = json("build-proof.json");
  const { request_id, attempt, outputs, packaging_commit, inputs } = proof;
  const {
    distribution,
    suite,
    version,
    source_commit,
    source_ref,
    package_version,
    package_format: format,
    validation: first,
  } = result;
  const lane = {
    id: distribution + "-" + (mode === "stable" ? "stable" : "rolling"),
    format,
    distribution,
    suite,
    channel: mode,
    version,
    sourceCommit: source_commit,
    sourceRef: source_ref,
    packageVersion: package_version,
  };
  assert(["stable", "preview"].includes(mode));
  assert.equal(distribution, "epel10");
  assert.equal(format, "rpm");
  assert.equal(suite, "");
  assert.match(version, /^[0-9][A-Za-z0-9.-]*$/);
  assert.match(source_commit, /^[a-f0-9]{40}$/);
  assert.match(packaging_commit, /^[a-f0-9]{40}$/);
  assert.match(request_id, /^\d+$/);
  assert(Number.isSafeInteger(attempt) && attempt > 0);
  assert.equal(candidate, lane.id + "-" + version);
  assert.equal(result.channel, mode);
  assert.equal(result.smoke_stage, "smoke-test");
  assert.deepEqual(proof, result.build);
  assert.deepEqual(json("bundle.json"), {
    schema: 1,
    request_id,
    lane: lane.id,
    attempt,
    files: outputs,
  });
  assert.deepEqual(
    proof,
    createProof({
      job: inputs.job,
      requestId: request_id,
      attempt,
      lane,
      conductorRevision: packaging_commit,
      builderImage: result.builder_image,
      nodeRuntimeDigest: inputs.base_digests.node_runtime,
      buildArgs: inputs.build_arguments,
      files: outputs.map(({ path, size, sha256 }) => ({
        name: path,
        data: { length: size },
        sha256,
      })),
      log: files.get("build.log").data,
    }),
  );
  const run_id = first.run_id;
  assert.equal(inputs.job.run_id, run_id);
  assert.match(run_id, /^\d+$/);
  const digest = "sha256:" + createHash("sha256").update(JSON.stringify(outputs)).digest("hex");
  const common = { request_id, attempt, source_commit, run_id };
  assert.deepEqual(first, {
    ...first,
    ...common,
    lane: lane.id,
    distribution,
    package_format: format,
    stage: "smoke-test",
    candidate_digest: digest,
  });
  validate(first, { coreField: "package_core", label: "smoke-test" });
  const validation = json("validation.json");
  assert.deepEqual(validation, first);
  const repository = createPaths().packageRepositoryUrl(lane);
  assert.deepEqual(json(".provenance-record.json"), {
    kind: "package",
    run_id,
    lane: lane.id,
    channel: mode,
    version,
    package_version,
    candidate_id: candidate,
    repository,
    provenance: repository + "provenance.json",
    source: { ref: source_ref, commit: source_commit },
    packaging_commit,
    build: proof,
    validation,
  });
  if (pending) {
    assert.equal(pending.candidate_run_id, run_id);
    assert.deepEqual(pending.validation, validation);
    const saved = { ...result };
    delete saved.build_log;
    const checkpoint = { ...pending.build };
    delete checkpoint.build_log;
    assert.deepEqual(checkpoint, {
      ...saved,
      request_id,
      attempt,
      conductor_revision: packaging_commit,
      candidate_digest: digest,
    });
  }
  return { lane, result, outputs };
}
