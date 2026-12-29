import notifyCompletion from "./notification.mjs";
import finalizeCompletion from "./finalize.mjs";
import summarizeLanes from "./lane-summary.mjs";

export default async function completeConductorRun({
  results,
  lanes,
  next,
  publicationValidationFailed,
  publicationErrors = [],
  runId,
  dryRun,
  env,
  hasRequiredImageFailure,
  log,
  generateReleaseReport,
  exists,
  notifyConductor,
  finalizePublication,
}) {
  const laneFailed = summarizeLanes({ results, lanes, hasRequiredImageFailure, log });
  if (laneFailed || publicationErrors.length) process.exitCode = 1;
  const partial = results.some(
    (result) => result.status === "fulfilled" && result.value.status === "partial",
  );
  const completion = await finalizeCompletion({
    runId,
    next,
    dryRun,
    env,
    generateReleaseReport,
    exists,
    log,
    publicationValidationFailed,
    finalizePublication,
    failed: publicationValidationFailed || publicationErrors.length > 0 || laneFailed,
    partial,
  });
  const completionFailed = completion.failed;
  await notifyCompletion({
    runId,
    results,
    dryRun,
    notifyConductor,
    report: completion.report,
    failed: publicationValidationFailed || publicationErrors.length > 0 || laneFailed,
    partial,
    reportFailed: completion.reportFailed,
    finalizationFailed: completion.finalizationFailed,
  });
  if (completionFailed) process.exitCode = 1;
  log(
    "run result",
    `run=${runId} lanes=${results.filter((result) => result.status === "fulfilled").length}/${results.length}`,
  );
  const successful =
    !laneFailed &&
    !partial &&
    !publicationErrors.length &&
    !publicationValidationFailed &&
    !completionFailed;
  return {
    successful,
    publicationReady: successful,
  };
}
