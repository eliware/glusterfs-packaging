import buildPlatformData from "./platform-data.mjs";
import createReleaseReportDocument from "./document.mjs";

export default function buildReleaseReportModel({
  runId,
  results,
  baseUrl,
  publicationValidationFailed = false,
}) {
  const data = buildPlatformData(results, publicationValidationFailed);
  const cardUrl = `${baseUrl}/metadata/runs/${runId}/release-card.png`;
  const reportUrl = `${baseUrl}/metadata/runs/${runId}/release-report.json`;
  const latestCardUrl = `${baseUrl}/metadata/latest-release-card.png`;
  function createReport() {
    return createReleaseReportDocument({
      runId,
      results,
      baseUrl,
      data,
      successful: data.successful,
      packageCount: data.packageCount,
      images: data.images,
      status: data.reportStatus,
    });
  }
  return {
    data,
    status: data.status,
    statusColor: data.statusColor,
    successful: data.successful,
    partial: data.partial,
    packageCount: data.packageCount,
    images: data.images,
    cardUrl,
    reportUrl,
    latestCardUrl,
    createReport,
  };
}
