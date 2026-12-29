import createCompletionReport from "./report.mjs";

export default async function notifyCompletion({
  runId,
  results,
  next,
  dryRun,
  env,
  generateReleaseReport,
  exists,
  log,
  publicationValidationFailed,
  notifyConductor,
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
    publicationValidationFailed,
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
  if (!dryRun) {
    const overallFailure = failed || reportFailed || finalizationFailed;
    await notifyConductor({
      title: "Conductor run completed",
      description: overallFailure
        ? finalizationFailed
          ? "The final repository manifest could not be signed or verified."
          : "The release run completed with one or more failed lanes."
        : partial
          ? "The release run completed with one or more failed optional image targets."
          : "The release run completed successfully; existing checkpoints were reused.",
      status: overallFailure ? "failure" : partial ? "warning" : "success",
      fields: [
        { name: "Run", value: runId },
        {
          name: "Lanes",
          value: `${results.filter((result) => result.status === "fulfilled").length}/${results.length} lanes completed`,
        },
        {
          name: "Optional target failures",
          value:
            results
              .flatMap((result) =>
                (result.value?.image_failures || []).map(
                  (failure) => `${failure.distribution}: ${failure.error}`,
                ),
              )
              .join("\n") || "None",
        },
      ],
      report,
    });
  }
  return { report, failed: reportFailed || finalizationFailed };
}
