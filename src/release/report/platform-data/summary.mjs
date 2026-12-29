const short = (value) => String(value).slice(0, 12);

export default function summarizePlatformResults(
  results,
  { packages, images, publicationValidationFailed = false },
) {
  const versions = new Set();
  const commits = new Set();
  const successful = results.filter(
    (result) =>
      result.status === "published" ||
      (result.status === "fulfilled" && result.value?.status !== "partial"),
  ).length;
  const partial = results.filter(
    (result) =>
      result.status === "partial" ||
      (result.status === "fulfilled" && result.value?.status === "partial"),
  ).length;
  const failed =
    publicationValidationFailed ||
    results.some((result) => !["published", "fulfilled", "partial"].includes(result.status));
  const packageCount = results.filter(
    (result) =>
      (result.status === "published" ||
        (result.status === "fulfilled" && result.value?.status !== "partial")) &&
      result.build?.package_format,
  ).length;
  for (const result of results) {
    if (!["published", "fulfilled", "partial"].includes(result.status)) continue;
    const build = result.build || {};
    if (build.version) versions.add(`${build.channel || "release"} ${build.version}`);
    if (build.source_commit || result.source_commit)
      commits.add(short(build.source_commit || result.source_commit));
  }
  return {
    versions: [...versions],
    commits: [...commits],
    validation: { passed: packages.passed + images.passed, total: packages.total + images.total },
    successful,
    partial,
    failed,
    packageCount,
    images: images.rows.length,
    status: failed
      ? "✕ VALIDATION FAILED"
      : partial
        ? "⚠ PARTIAL SUCCESS"
        : "✓ PASSED · VALIDATION",
    statusColor: failed ? "#ef6b73" : partial ? "#f5c451" : "#55d68a",
    reportStatus: failed ? "attention" : partial ? "partial_success" : "certified",
  };
}
