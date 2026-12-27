import recordImageSuccess from "./image/success.mjs";
import recordImageFailure from "./image/failure.mjs";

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
      ({ checkpoint, imageFailures } = await recordImageFailure({
        skipPublication,
        lane,
        imageResult,
        imageJob: imageJobs[imageIndex],
        checkpoint,
        imageFailures,
        publishedCandidate,
        baseImages,
        baseImageDigests,
        writeImageFailureProvenance,
        saveStageCheckpoint,
        log,
      }));
      continue;
    }
    ({ checkpoint, images } = await recordImageSuccess({
      lane,
      value: imageResult.value,
      checkpoint,
      images,
      saveStageCheckpoint,
      log,
      notifyConductor,
    }));
  }
  return { checkpoint, images, imageFailures };
}
