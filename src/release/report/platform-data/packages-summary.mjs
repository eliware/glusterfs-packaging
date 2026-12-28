import collectPlatformPackages from "./packages.mjs";

export default function summarizePackages(results) {
  const summary = { rows: [], passed: 0, total: 0 };
  for (const result of results) {
    if (!["published", "fulfilled", "partial"].includes(result.status)) continue;
    const packages = collectPlatformPackages(result);
    summary.rows.push(...packages.rows);
    summary.passed += packages.passed;
    summary.total += packages.total;
  }
  return summary;
}
