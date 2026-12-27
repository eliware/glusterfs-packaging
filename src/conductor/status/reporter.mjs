import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import compareStatusReports from "../../conductor-status/compare.mjs";
import filterDisplayedStatusReports from "../../conductor-status/filter.mjs";
import formatStatusLine from "../../conductor-status/line.mjs";

export default function createConductorStatusReporter({
  directory,
  log,
  readDirectory = readdir,
  read = readFile,
  join = path.join,
  filterReports = filterDisplayedStatusReports,
  compareReports = compareStatusReports,
  formatLine = formatStatusLine,
  printSeparator = console.log,
}) {
  return async function reportStatus() {
    let reports = [];
    try {
      reports = await Promise.all(
        (await readDirectory(directory))
          .filter((name) => name.endsWith(".json"))
          .map(async (name) => {
            const value = JSON.parse(await read(join(directory, name), "utf8"));
            if (value.log_file) {
              try {
                const contents = await read(value.log_file, "utf8");
                value.log = `${contents.split(/\r?\n/).filter(Boolean).length}`;
              } catch {}
            }
            return value;
          }),
      );
    } catch {
      return;
    }
    reports = filterReports(reports).sort(compareReports);
    if (!reports.length) return;
    log("status report");
    for (const value of reports) log(formatLine(value));
    printSeparator("====================================");
  };
}
