import path from "node:path";

export default async function publishReleaseReport({
  runId,
  results,
  env,
  generateReleaseReport,
  exists,
  log,
  publicationValidationFailed = false,
}) {
  try {
    const publicationRoot = env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository");
    const report = await generateReleaseReport({
      runId,
      results,
      outputRoot: publicationRoot,
      publicationValidationFailed,
      updateLatest: !publicationValidationFailed,
    });
    const files = [
      path.join(publicationRoot, "metadata", "runs", runId, "release-card.png"),
      path.join(publicationRoot, "metadata", "runs", runId, "release-report.json"),
    ];
    if (!(await Promise.all(files.map((file) => exists(file)))).every(Boolean))
      throw new Error("release report artifacts were not written to the publication root");
    log("release report published", report.cardUrl);
    return { report, failed: false };
  } catch (error) {
    log("release report failed", error.message);
    return { report: null, failed: true };
  }
}
