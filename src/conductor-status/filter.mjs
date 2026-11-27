export default function filterDisplayedStatusReports(reports) {
  return reports.filter((report) => ["queued", "in_progress", "failure"].includes(report.state));
}
