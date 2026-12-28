export default async function recordImageFailure({
  skipPublication,
  lane,
  imageResult,
  imageJob,
  checkpoint,
  imageFailures,
  publishedCandidate,
  baseImages,
  baseImageDigests,
  writeImageFailureProvenance,
  saveStageCheckpoint,
  log,
}) {
  const error = imageResult.reason;
  const message = error?.stack || String(error);
  const distribution = error?.distribution || imageJob?.distribution || "unknown";
  let failureProvenance = "";
  try {
    failureProvenance = await writeImageFailureProvenance(
      lane,
      distribution,
      publishedCandidate,
      error,
    );
  } catch (provenanceError) {
    log(`${lane.id}: failure provenance failed`, provenanceError.message);
  }
  imageFailures.push({
    distribution,
    status: "failed",
    error: message,
    provenance: failureProvenance,
  });
  checkpoint = {
    ...checkpoint,
    images: {
      ...checkpoint.images,
      [distribution]: {
        status: "failed",
        source_commit: lane.sourceCommit,
        package_candidate: publishedCandidate,
        base_image: error?.base_key ? baseImages[error.base_key] : null,
        base_image_digest: error?.base_key ? baseImageDigests[error.base_key] : null,
        distribution,
        error: message,
        pending_publication: error?.pendingPublication || null,
        provenance: failureProvenance,
        failed_at: new Date().toISOString(),
      },
    },
  };
  if (!skipPublication) await saveStageCheckpoint(lane, checkpoint);
  log(`${lane.id}: image failed`, `${distribution} ${message.split("\n", 1)[0]}`);
  return { checkpoint, imageFailures };
}
