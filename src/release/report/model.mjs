import { default as withMetadataVersion } from "../../metadata/version/with-version.mjs";
import buildPlatformData from "./platform-data.mjs";

export default function buildReleaseReportModel({ runId, results, baseUrl }) {
  const successful = results.filter(
    (result) => result.status === "published" || result.status === "fulfilled",
  ).length;
  const partial = results.filter((result) => result.status === "partial").length;
  const failed = results.filter(
    (result) => !["published", "fulfilled", "partial"].includes(result.status),
  ).length;
  const data = buildPlatformData(results);
  const packageCount = results.filter(
    (result) =>
      (result.status === "published" || result.status === "fulfilled") &&
      result.build?.package_format,
  ).length;
  const images = data.platforms.reduce((total, platform) => total + platform.images.length, 0);
  const status = failed
    ? "✕ VALIDATION FAILED"
    : partial
      ? "⚠ PARTIAL SUCCESS"
      : "✓ PASSED · VALIDATION";
  const statusColor = failed ? "#ef6b73" : partial ? "#f5c451" : "#55d68a";
  const cardUrl = `${baseUrl}/metadata/runs/${runId}/release-card.png`;
  const reportUrl = `${baseUrl}/metadata/runs/${runId}/release-report.json`;
  const latestCardUrl = `${baseUrl}/metadata/latest-release-card.png`;
  function createReport() {
    return withMetadataVersion({
      run_id: runId,
      generated: new Date().toISOString(),
      status: failed ? "attention" : partial ? "partial_success" : "certified",
      lanes_successful: successful,
      lanes_total: results.length,
      package_lanes: packageCount,
      image_count: images,
      platforms: data.platforms,
      versions: data.versions,
      source_commits: data.commits,
      validation: data.validation,
      card: {
        png: cardUrl,
        latest: latestCardUrl,
        report: reportUrl,
        width: 1200,
        height: 630,
        type: "image/png",
      },
    });
  }
  return {
    data,
    status,
    statusColor,
    successful,
    partial,
    packageCount,
    images,
    cardUrl,
    reportUrl,
    latestCardUrl,
    createReport,
  };
}
