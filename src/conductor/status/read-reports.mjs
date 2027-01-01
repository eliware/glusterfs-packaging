import { constants, readdir, open } from "node:fs/promises";
import path from "node:path";

export default async function readStatusReports({
  directory,
  readDirectory = readdir,
  openReport = open,
}) {
  try {
    const reports = [];
    for (const name of await readDirectory(directory)) {
      if (!name.endsWith(".json")) continue;
      const file = await openReport(
        path.join(directory, name),
        constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
      );
      try {
        const stat = await file.stat();
        if (!stat.isFile() || stat.nlink !== 1) continue;
        const report = JSON.parse(await file.readFile("utf8"));
        delete report.log_file;
        reports.push(report);
      } finally {
        await file.close();
      }
    }
    return reports;
  } catch {
    return [];
  }
}
