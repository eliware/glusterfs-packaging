import path from "node:path";
import { copyFile, writeFile } from "node:fs/promises";
import renderReleaseCard from "./render-card.mjs";
import updateLatestReleaseArtifacts from "./update-latest.mjs";
export default async function writeReleaseReportFiles({
  directory,
  html,
  createReport,
  outputRoot,
  runId,
  reportUrl,
  latestCardUrl,
  updateLatest = true,
}) {
  const htmlPath = path.join(directory, "release-card.html");
  const pngPath = path.join(directory, "release-card.png");
  const reportPath = path.join(directory, "release-report.json");
  await writeFile(htmlPath, html);
  await renderReleaseCard({ html, pngPath });
  const report = createReport();
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  if (updateLatest)
    await updateLatestReleaseArtifacts({
      outputRoot,
      pngPath,
      runId,
      reportUrl,
      latestCardUrl,
      copyFile,
      writeFile,
    });
}
