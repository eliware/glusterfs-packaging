import publishReleaseReport from "./release-report.mjs";

export default async function createCompletionReport({ dryRun, ...options }) {
  if (dryRun) return { report: null, failed: false };
  return publishReleaseReport(options);
}
