import validateImageSmoke from "../run/image/buildkit/validation.mjs";
import validateImageBuildRecord from "../image/buildkit/validate-build-record.mjs";
import expectedImageLabels from "../image/expected-labels.mjs";

export default function verifyIdentity({
  imageCheckpoint,
  lane,
  runId,
  packagingCommit,
  distribution,
  provenance,
}) {
  let identityValid = true;
  const result = imageCheckpoint?.result;
  const publishedBuild =
    imageCheckpoint?.status === "published" && result?.build?.provider === "buildkit";
  if (result?.build?.provider === "buildkit") {
    if (publishedBuild) {
      if (
        provenance !== `/metadata/runs/${result.run_id}/${lane.id}/${distribution}/provenance.json`
      )
        return { identityValid: false };
      runId = result.run_id;
      packagingCommit = result.packaging_commit;
    }
    try {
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
      validateImageBuildRecord({
        build: result.build,
        lane,
        distribution,
        result,
        packagingCommit,
      });
    } catch {
      identityValid = false;
    }
  } else if (result?.build && result.build.provider !== "actions") {
    identityValid = false;
  }
  return { identityValid, publishedBuild, runId, packagingCommit };
}
