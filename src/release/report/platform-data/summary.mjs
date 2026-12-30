import collectRevisions from "./revisions.mjs";
export default function summarizePlatformResults(
  results,
  { packages, images, publicationValidationFailed = false },
) {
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
  return {
    ...collectRevisions(results),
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
