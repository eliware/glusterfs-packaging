import path from "node:path";
import { mkdir, readFile } from "node:fs/promises";
import buildReleaseReportModel from "./model.mjs";
import buildReleaseCardHtml from "./card/html.mjs";
import buildReleaseCardFields from "./card/fields.mjs";
import writeReleaseReportFiles from "./files.mjs";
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
  await writeReleaseReportFiles({
    directory,
    html,
    createReport,
    outputRoot,
    runId,
    reportUrl,
    latestCardUrl,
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
