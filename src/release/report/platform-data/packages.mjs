import packageRow from "../platform/package.mjs";
import countValidationChecks from "./validation.mjs";

const RPM_PLATFORM_IDS = ["centos-stream", "rocky", "alma", "oracle"];

export default function collectPlatformPackages(result) {
  const build = result.build || {};
  const ids =
    build.package_format === "rpm" ? RPM_PLATFORM_IDS : [build.distribution].filter(Boolean);
  const validation = countValidationChecks(result.package?.validation || build.validation);
  return {
    rows: ids.map((platformId) => ({ platformId, row: packageRow(result) })),
    passed: validation.passed,
    total: validation.total,
  };
}
