import path from "node:path";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import buildReleaseReportModel from "./model.mjs";
import buildReleaseCardHtml from "./card/html.mjs";
import buildReleaseCardFields from "./card/fields.mjs";
import renderReleaseCard from "./render-card.mjs";
import updateLatestReleaseArtifacts from "./update-latest.mjs";
export default async function generateReleaseReport({
  runId,
  results,
  outputRoot = "/var/eliware/glusterfs-repository",
  baseUrl = "https://glusterfs.eliware.org",
}) {
  const directory = path.join(outputRoot, "metadata", "runs", runId);
  await mkdir(directory, { recursive: true });
  const logo = await readFile(new URL("../../../assets/eliware-brand.svg", import.meta.url));
  const logoData = `data:image/svg+xml;base64,${logo.toString("base64")}`;
  const {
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
  } = buildReleaseReportModel({ runId, results, baseUrl });
  const html = buildReleaseCardHtml({
    data,
    status,
    statusColor,
    logoData,
    runId,
    successful,
    resultCount: results.length,
    packageCount,
    images,
  });
  const fields = buildReleaseCardFields({ data, baseUrl });
  const htmlPath = path.join(directory, "release-card.html");
  const pngPath = path.join(directory, "release-card.png");
  const reportPath = path.join(directory, "release-report.json");
  await writeFile(htmlPath, html);
  await renderReleaseCard({ html, pngPath });
  const report = createReport();
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  await updateLatestReleaseArtifacts({
    outputRoot,
    pngPath,
    runId,
    reportUrl,
    latestCardUrl,
    copyFile,
    writeFile,
  });
  return {
    cardUrl,
    reportUrl,
    latestCardUrl,
    fields,
    imageCount: images,
    packageCount,
    successful,
    partial,
    total: results.length,
  };
}
