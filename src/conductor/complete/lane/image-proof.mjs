import validateImageBuildRecord from "../../image/buildkit/validate-build-record.mjs";
import validateImageSmoke from "../../run/image/buildkit/validation.mjs";
import expectedImageLabels from "../../image/expected-labels.mjs";

export default function validateCompletedLaneImage({
  imageResult,
  lane,
  distribution,
  runId,
  packagingCommit,
  recoveryIdentity,
  recovered,
}) {
  if (imageResult.run_id !== runId)
    throw new Error(
      `${lane.id}/${distribution}: image result run ID does not match its checkpoint`,
    );
  validateImageBuildRecord({
    build: imageResult.build,
    lane,
    distribution,
    result: imageResult,
    packagingCommit,
  });
  if (recovered && !recoveryIdentity)
    throw new Error(
      `${lane.id}/${distribution}: recovered image request has no checkpoint identity`,
    );
  if (
    recoveryIdentity &&
    (recoveryIdentity.run_id !== imageResult.run_id ||
      recoveryIdentity.request_id !== imageResult.request_id ||
      recoveryIdentity.attempt !== imageResult.attempt ||
      recoveryIdentity.build_request_id !== imageResult.build?.request_id ||
      recoveryIdentity.build_attempt !== imageResult.build?.attempt)
  )
    throw new Error(
      `${lane.id}/${distribution}: recovered image request does not match its checkpoint`,
    );
  return validateImageSmoke({
    validation: imageResult.container_validation,
    runId,
    lane,
    distribution,
    identity: {
      run_id: runId,
      lane: lane.id,
      request_id: imageResult.request_id,
      attempt: imageResult.attempt,
      distribution,
      stage: "smoke-3",
      source_commit: lane.sourceCommit,
      candidate_digest: imageResult.digest,
    },
    expectedLabels: expectedImageLabels({ lane, distribution, fields: imageResult }),
    requireStoredIdentity: true,
  });
}
