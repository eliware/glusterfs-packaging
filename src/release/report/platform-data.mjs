import collectPlatformPackages from "./platform-data/packages.mjs";
import collectPlatformImages from "./platform-data/images.mjs";
import collectPlatformFailures from "./platform-data/failures.mjs";

const PLATFORM_LABELS = {
  "centos-stream": "CentOS Stream 10",
  rocky: "Rocky Linux 10",
  alma: "AlmaLinux 10",
  oracle: "Oracle Linux 10",
  debian: "Debian 12",
  ubuntu: "Ubuntu 24.04",
};
const short = (value) => String(value).slice(0, 12);

export default function buildPlatformData(results) {
  const platforms = new Map(
    Object.keys(PLATFORM_LABELS).map((id) => [
      id,
      {
        id,
        label: PLATFORM_LABELS[id],
        packages: [],
        images: [],
        failures: [],
      },
    ]),
  );
  let passedChecks = 0;
  let totalChecks = 0;
  const versions = new Set();
  const commits = new Set();
  for (const result of results) {
    if (!["published", "fulfilled", "partial"].includes(result.status)) {
      for (const failure of collectPlatformFailures(result))
        platforms.get(failure.platformId).failures.push(failure.message);
      continue;
    }
    const build = result.build || {};
    const packages = collectPlatformPackages(result);
    for (const { platformId, row } of packages.rows) platforms.get(platformId)?.packages.push(row);
    if (build.version) versions.add(`${build.channel || "release"} ${build.version}`);
    if (build.source_commit || result.source_commit)
      commits.add(short(build.source_commit || result.source_commit));
    passedChecks += packages.passed;
    totalChecks += packages.total;
    const images = collectPlatformImages(result);
    for (const { platformId, row } of images.rows) platforms.get(platformId).images.push(row);
    passedChecks += images.passed;
    totalChecks += images.total;
    for (const failure of collectPlatformFailures(result))
      platforms.get(failure.platformId).failures.push(failure.message);
  }
  return {
    platforms: [...platforms.values()].filter(
      (platform) => platform.packages.length || platform.images.length || platform.failures.length,
    ),
    versions: [...versions],
    commits: [...commits],
    validation: { passed: passedChecks, total: totalChecks },
  };
}
