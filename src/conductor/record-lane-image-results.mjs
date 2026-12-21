export default async function recordLaneImageResults({
  skipPublication,
  lane,
  imageResults,
  imageJobs,
  checkpoint,
  images,
  imageFailures,
  publishedCandidate,
  baseImages,
  baseImageDigests,
  writeImageFailureProvenance,
  saveStageCheckpoint,
  log,
  notifyConductor,
}) {
  for (const [imageIndex, imageResult] of imageResults.entries()) {
    if (imageResult.status === "rejected") {
      const error = imageResult.reason;
      const message = error?.stack || String(error);
      const distribution = error?.distribution || imageJobs[imageIndex]?.distribution || "unknown";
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
            provenance: failureProvenance,
            failed_at: new Date().toISOString(),
          },
        },
      };
      if (!skipPublication) await saveStageCheckpoint(lane, checkpoint);
      log(`${lane.id}: image failed`, `${distribution} ${message.split("\n", 1)[0]}`);
      continue;
    }
    const { distribution, imageResult: resultImage, imageCheckpoint } = imageResult.value;
    images.push(resultImage);
    checkpoint = {
      ...checkpoint,
      images: { ...checkpoint.images, [distribution]: imageCheckpoint },
    };
    await saveStageCheckpoint(lane, checkpoint);
    log(`${lane.id}: image passed`, distribution);
    await notifyConductor({
      title: `${lane.id} ${distribution} image checkpoint passed`,
      description: "Image build, smoke test, provenance, and publication completed.",
      status: "success",
      fields: [
        { name: "Version", value: lane.version },
        { name: "Image", value: resultImage.image },
        { name: "Digest", value: `${resultImage.digest.slice(0, 19)}…` },
      ],
    });
  }
  return { checkpoint, images, imageFailures };
}
