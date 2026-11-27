import formatStatusProgress from "./progress.mjs";
export default function formatStatusLine(report) {
  return `${report.state || "unknown"} stage=${report.stage || "github"} ${formatStatusProgress(report)} run=${report.run_id || "pending"} lane=${report.label || "unknown"}`;
}
