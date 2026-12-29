import createCompletionReport from "./report.mjs";

export default async function finalizeCompletion({
  runId,
  next,
  dryRun,
  env,
  generateReleaseReport,
  exists,
  log,
  publicationValidationFailed,
  failed,
  partial,
  finalizePublication,
}) {
  const reportResult = await createCompletionReport({
    dryRun,
    runId,
    results: next.runs.at(-1).results,
    env,
    generateReleaseReport,
    exists,
    log,
    publicationValidationFailed: publicationValidationFailed || failed || partial,
  });
  const { report, failed: reportFailed } = reportResult;
  let finalizationFailed = false;
  if (!dryRun && !failed && !partial && !reportFailed) {
    try {
      if (typeof finalizePublication !== "function")
        throw new Error("final repository signing and verification are not configured");
      await finalizePublication();
    } catch (error) {
      log("final repository signing or verification failed", error.message);
      finalizationFailed = true;
    }
  }
  return {
    report,
    reportFailed,
    finalizationFailed,
    failed: reportFailed || finalizationFailed,
  };
}
