import validateImageSmoke from "../run/image/buildkit/validation.mjs";
import validateImageBuildRecord from "../image/buildkit/validate-build-record.mjs";
import expectedImageLabels from "../image/expected-labels.mjs";

export default function getImageRecoveryIdentity(
  result,
  { runId, lane, distribution, packagingCommit },
) {
  if (result?.build?.provider !== "buildkit")
    throw new Error("pending direct image build has no supported BuildKit provider");
  if (result.run_id !== runId)
    throw new Error("pending image result run ID does not match its durable checkpoint");
  validateImageBuildRecord({
    build: result.build,
    lane,
    distribution,
    result,
    packagingCommit,
  });
  validateImageSmoke({
    validation: result.container_validation,
    runId,
    lane,
    distribution,
    identity: {
      run_id: runId,
      lane: lane.id,
      request_id: result.request_id,
      attempt: result.attempt,
      distribution,
      stage: "smoke-3",
      source_commit: lane.sourceCommit,
      candidate_digest: result.digest,
    },
    expectedLabels: expectedImageLabels({ lane, distribution, fields: result }),
    requireStoredIdentity: true,
  });
  return {
    run_id: result.run_id,
    request_id: result.request_id,
    attempt: result.attempt,
    build_request_id: result.build.request_id,
    build_attempt: result.build.attempt,
  };
}
