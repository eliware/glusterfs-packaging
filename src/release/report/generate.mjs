import path from "node:path";
import { mkdir } from "node:fs/promises";
import buildReleaseReportModel from "./model.mjs";
import buildReleaseCardHtml from "./card/html.mjs";
import buildReleaseCardFields from "./card/fields.mjs";
import writeReleaseReportFiles from "./files.mjs";
import readReleaseLogo from "./card/logo.mjs";
export default async function generateReleaseReport({
  runId,
  results,
  outputRoot = "/var/eliware/glusterfs-repository",
  baseUrl = "https://glusterfs.eliware.org",
  publicationValidationFailed = false,
  updateLatest = true,
}) {
  const directory = path.join(outputRoot, "metadata", "runs", runId);
  await mkdir(directory, { recursive: true });
  const logoData = await readReleaseLogo();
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
  } = buildReleaseReportModel({ runId, results, baseUrl, publicationValidationFailed });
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
  await writeReleaseReportFiles({
    directory,
    html,
    createReport,
    outputRoot,
    runId,
    reportUrl,
    latestCardUrl,
    updateLatest,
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
