import path from "node:path";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer";
import { withMetadataVersion } from "../../metadata/version.mjs";
import buildPlatformData from "./platform-data.mjs";
import buildReleaseCardHtml from "./card-html.mjs";
export default async function generateReleaseReport({
  runId,
  results,
  outputRoot = "/mnt/pvc/gluster-repository-http",
  baseUrl = "https://glusterfs.eliware.org",
}) {
  const directory = path.join(outputRoot, "metadata", "runs", runId);
  await mkdir(directory, { recursive: true });
  const logo = await readFile(new URL("../../../assets/eliware-brand.svg", import.meta.url));
  const logoData = `data:image/svg+xml;base64,${logo.toString("base64")}`;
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
  const card = buildReleaseCardHtml({
    data,
    baseUrl,
    status,
    statusColor,
    logoData,
    runId,
    successful,
    resultCount: results.length,
    packageCount,
    images,
  });
  const html = card.html;
  const fields = card.fields;
  const htmlPath = path.join(directory, "release-card.html");
  const pngPath = path.join(directory, "release-card.png");
  const reportPath = path.join(directory, "release-report.json");
  await writeFile(htmlPath, html);
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "load" });
    await page.screenshot({ path: pngPath, type: "png" });
  } finally {
    await browser.close();
  }
  const report = withMetadataVersion({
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
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  const latestPath = path.join(outputRoot, "metadata", "latest-release-card.png");
  await copyFile(pngPath, latestPath);
  await writeFile(
    path.join(outputRoot, "metadata", "latest-release-report.json"),
    `${JSON.stringify(withMetadataVersion({ run_id: runId, report: reportUrl, card: latestCardUrl }), null, 2)}\n`,
  );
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
