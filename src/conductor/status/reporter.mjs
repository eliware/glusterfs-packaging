import compareStatusReports from "../../conductor-status/compare.mjs";
import filterDisplayedStatusReports from "../../conductor-status/filter.mjs";
import formatStatusLine from "../../conductor-status/line.mjs";

export default function createConductorStatusReporter({
  directory,
  log,
  readReports,
  filterReports = filterDisplayedStatusReports,
  compareReports = compareStatusReports,
  formatLine = formatStatusLine,
  printSeparator = console.log,
}) {
  return async function reportStatus() {
    let reports = await readReports({ directory });
    reports = filterReports(reports).sort(compareReports);
    if (!reports.length) return;
    log("status report");
    for (const value of reports) log(formatLine(value));
    printSeparator("====================================");
  };
}
