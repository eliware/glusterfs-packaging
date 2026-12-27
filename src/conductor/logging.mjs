import writeLocalStatus from "../conductor-status/write.mjs";
import createConductorStatusReporter from "./status/reporter.mjs";
import readStatusReports from "./status/read-reports.mjs";
export default function createConductorStatus(
  { directory, runId, log },
  { createReporter = createConductorStatusReporter } = {},
) {
  let reporter;
  const report = createReporter({ directory, log, readReports: readStatusReports });
  const localStatus = (key, label, stage) => {
    return {
      update: (status) => writeLocalStatus({ directory, key, label, stage, runId, status }),
    };
  };
  return {
    localStatus,
    start() {
      if (process.env.CONDUCTOR_STATUS_REPORTS !== "1") return;
      reporter = setInterval(() => {
        report().catch((error) => log("status report failed", error.message));
      }, 10000);
      reporter.unref();
    },
    stop() {
      if (reporter) clearInterval(reporter);
    },
  };
}
