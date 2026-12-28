import summarizePackages from "./platform-data/packages-summary.mjs";
import summarizeImages from "./platform-data/images-summary.mjs";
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
  const versions = new Set();
  const commits = new Set();
  const packages = summarizePackages(results);
  const images = summarizeImages(results);
  for (const { platformId, row } of packages.rows) platforms.get(platformId)?.packages.push(row);
  for (const { platformId, row } of images.rows) platforms.get(platformId)?.images.push(row);
  for (const result of results) {
    if (!["published", "fulfilled", "partial"].includes(result.status)) {
      for (const failure of collectPlatformFailures(result))
        platforms.get(failure.platformId).failures.push(failure.message);
      continue;
    }
    const build = result.build || {};
    if (build.version) versions.add(`${build.channel || "release"} ${build.version}`);
    if (build.source_commit || result.source_commit)
      commits.add(short(build.source_commit || result.source_commit));
    for (const failure of collectPlatformFailures(result))
      platforms.get(failure.platformId).failures.push(failure.message);
  }
  return {
    platforms: [...platforms.values()].filter(
      (platform) => platform.packages.length || platform.images.length || platform.failures.length,
    ),
    versions: [...versions],
    commits: [...commits],
    validation: { passed: packages.passed + images.passed, total: packages.total + images.total },
  };
}
