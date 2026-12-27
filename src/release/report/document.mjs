import withMetadataVersion from "../../metadata/version/with-version.mjs";

export default function createReleaseReportDocument({
  runId,
  results,
  baseUrl,
  data,
  successful,
  packageCount,
  images,
  status,
  now = () => new Date(),
}) {
  const cardUrl = `${baseUrl}/metadata/runs/${runId}/release-card.png`;
  const reportUrl = `${baseUrl}/metadata/runs/${runId}/release-report.json`;
  const latestCardUrl = `${baseUrl}/metadata/latest-release-card.png`;
  return withMetadataVersion({
    run_id: runId,
    generated: now().toISOString(),
    status,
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
