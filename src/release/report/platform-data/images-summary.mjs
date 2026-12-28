import collectPlatformImages from "./images.mjs";

export default function summarizeImages(results) {
  const summary = { rows: [], passed: 0, total: 0 };
  for (const result of results) {
    if (!["published", "fulfilled", "partial"].includes(result.status)) continue;
    const images = collectPlatformImages(result);
    summary.rows.push(...images.rows);
    summary.passed += images.passed;
    summary.total += images.total;
  }
  return summary;
}
