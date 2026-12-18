import path from "node:path";
import { default as withMetadataVersion } from "../../metadata/version/with-version.mjs";

export default async function updateLatestReleaseArtifacts({
  outputRoot,
  pngPath,
  runId,
  reportUrl,
  latestCardUrl,
  copyFile,
  writeFile,
}) {
  await copyFile(pngPath, path.join(outputRoot, "metadata", "latest-release-card.png"));
  const latestReport = withMetadataVersion({
    run_id: runId,
    report: reportUrl,
    card: latestCardUrl,
  });
  await writeFile(
    path.join(outputRoot, "metadata", "latest-release-report.json"),
    `${JSON.stringify(latestReport, null, 2)}\n`,
  );
}
