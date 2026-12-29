export default async function finishLaneResult({
  lane,
  dryRun,
  skipPublication,
  candidate,
  result,
  validationTemp,
  rm,
  log,
  imageFailures,
  checkpoint,
  images,
  imagesChanged,
  smoke,
  baseImageReference,
  baseDigest,
}) {
  try {
    if (!dryRun && !skipPublication && candidate) {
      await rm(candidate, { recursive: true, force: true });
      if (result.build_log) await rm(result.build_log, { force: true });
      log(`${lane.id}: cleaned candidate and build log`);
    }
  } finally {
    if (validationTemp) await rm(validationTemp, { recursive: true, force: true });
  }
  return {
    id: lane.id,
    status: imageFailures.length
      ? "partial"
      : dryRun
        ? "dry-run"
        : skipPublication
          ? "not-published"
          : "published",
    source_commit: lane.sourceCommit,
    base_image: baseImageReference(lane),
    base_image_digest: baseDigest(lane),
    candidate,
    build: result,
    smoke,
    images: checkpoint.images || {},
    package: checkpoint.package,
    package_failures: checkpoint.package_failures,
    image_results: images,
    image_failures: imageFailures,
    changed: Boolean(candidate || imagesChanged),
  };
}
