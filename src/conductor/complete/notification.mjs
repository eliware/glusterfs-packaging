export default async function notifyCompletion({
  runId,
  results,
  dryRun,
  notifyConductor,
  report,
  failed,
  partial,
  reportFailed,
  finalizationFailed,
}) {
  if (dryRun) return;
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
