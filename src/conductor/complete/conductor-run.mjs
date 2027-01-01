import completionResult from "./result.mjs";
import lanePassed from "./lane/passed.mjs";
import notifyCompletion from "./notification.mjs";
import finalizeCompletion from "./finalize.mjs";
import summarizeLanes from "./lane/summary.mjs";

export default async function completeConductorRun({
  results,
  lanes,
  next,
  publicationValidationFailed,
  publicationErrors = [],
  runId,
  dryRun,
  env,
  log,
  exists,
  notifyConductor,
  finalizePublication,
}) {
  const laneFailed = summarizeLanes({ results, lanes, log });
  const failed = publicationValidationFailed || publicationErrors.length > 0 || laneFailed;
  const partial = results.some((result) => result.status === "fulfilled" && !lanePassed(result));
  const completion = await finalizeCompletion({
    runId,
    next,
    dryRun,
    env,
    exists,
    log,
    publicationValidationFailed,
    finalizePublication,
    failed,
    partial,
  });
  const result = completionResult({ failed, partial, finalizationFailed: completion.failed });
  await notifyCompletion({
    runId,
    results,
    dryRun,
    notifyConductor,
    report: completion.report,
    failed,
    partial,
    reportFailed: completion.reportFailed,
    finalizationFailed: completion.finalizationFailed,
  });
  log(
    "run result",
    `run=${runId} success=${result.successful} lanes=${results.filter(lanePassed).length}/${results.length}`,
  );
  return result;
}
