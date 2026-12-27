import path from "node:path";

export default async function completeConductorRun({
  results,
  lanes,
  next,
  publicationValidationFailed,
  runId,
  dryRun,
  env,
  hasRequiredImageFailure,
  log,
  generateReleaseReport,
  exists,
  notifyConductor,
}) {
  if (
    results.some(
      (result, index) =>
        result.status === "rejected" ||
        (result.status === "fulfilled" &&
          hasRequiredImageFailure(lanes[index], result.value.image_failures)),
    )
  )
    process.exitCode = 1;
  log(
    "lane summary",
    results
      .map((result, index) => {
        const lane = lanes[index];
        if (result.status === "rejected") return `${lane.id}=failed`;
        return `${lane.id}=${result.value.status === "partial" ? "partial" : "ok"}(${Object.keys(result.value.images || {}).length} images)`;
      })
      .join(" "),
  );
  log(
    "run completed",
    `${results.filter((result) => result.status === "fulfilled").length}/${results.length} lanes successful`,
  );
  let report = null;
  let reportFailed = false;
  if (!dryRun) {
    try {
      const publicationRoot = env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository");
      report = await generateReleaseReport({
        runId,
        results: next.runs.at(-1).results,
        outputRoot: publicationRoot,
      });
      const files = [
        path.join(publicationRoot, "metadata", "runs", runId, "release-card.png"),
        path.join(publicationRoot, "metadata", "runs", runId, "release-report.json"),
      ];
      if (!(await Promise.all(files.map((file) => exists(file)))).every(Boolean))
        throw new Error("release report artifacts were not written to the publication root");
      log("release report published", report.cardUrl);
    } catch (error) {
      reportFailed = true;
      log("release report failed", error.message);
      process.exitCode = 1;
    }
  }
  if (!dryRun) {
    const failed =
      publicationValidationFailed ||
      process.exitCode === 1 ||
      results.some((result) => result.status === "rejected");
    const partial = results.some(
      (result) => result.status === "fulfilled" && result.value.status === "partial",
    );
    await notifyConductor({
      title: "Conductor run completed",
      description: failed
        ? "The release run completed with one or more failed lanes."
        : partial
          ? "The release run completed with one or more failed optional image targets."
          : "The release run completed successfully; existing checkpoints were reused.",
      status: failed ? "failure" : partial ? "warning" : "success",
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
  log(
    "run result",
    `run=${runId} lanes=${results.filter((result) => result.status === "fulfilled").length}/${results.length}`,
  );
  const successful =
    !results.some((result) => result.status === "rejected") && process.exitCode !== 1;
  return {
    successful,
    publicationReady: successful && !publicationValidationFailed && !reportFailed,
  };
}
