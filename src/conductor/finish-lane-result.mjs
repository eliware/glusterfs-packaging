export default async function finishLaneResult({
  lane,
  dryRun,
  skipPublication,
  candidate,
  result,
  validationTemp,
  rm,
  log,
  checkpoint,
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
    status: dryRun ? "dry-run" : skipPublication ? "not-published" : "published",
    source_commit: lane.sourceCommit,
    base_image: baseImageReference(lane),
    base_image_digest: baseDigest(lane),
    candidate,
    build: result,
    smoke,
    package: checkpoint.package,
    package_failures: checkpoint.package_failures,
    changed: Boolean(candidate),
  };
}
