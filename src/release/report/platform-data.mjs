const PLATFORM_LABELS = {
  "centos-stream": "CentOS Stream 10",
  rocky: "Rocky Linux 10",
  alma: "AlmaLinux 10",
  oracle: "Oracle Linux 10",
  debian: "Debian 12",
  ubuntu: "Ubuntu 24.04",
};
const RPM_PLATFORM_IDS = ["centos-stream", "rocky", "alma", "oracle"];

const short = (value = "") => String(value).slice(0, 12);
const imageEntries = (result) => Object.values(result.images || {});
const packageValidation = (result) => result.package?.validation || result.build?.validation;
const checks = (validation) => Object.values(validation?.checks || {});
const checkCounts = (validation) => {
  const values = checks(validation);
  return {
    passed: values.filter((check) => check?.status === "passed").length,
    total: values.length,
  };
};

function imageUrl(image) {
  const repository = String(image || "")
    .replace(/^ghcr\.io\//, "")
    .split(":")[0];
  return repository
    ? `https://github.com/eliware/glusterfs-packaging/pkgs/container/${repository.split("/").at(-1)}`
    : "";
}

function platformForPackage(result) {
  return result.build?.package_format === "rpm" ? "centos-stream" : result.build?.distribution;
}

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
    if (
      result.status !== "published" &&
      result.status !== "fulfilled" &&
      result.status !== "partial"
    ) {
      const lane = result.id || result.lane || "unknown lane";
      const target = platforms.get(lane.startsWith("epel") ? "centos-stream" : lane.split("-")[0]);
      (target || platforms.get("centos-stream")).failures.push(result.error || "lane failed");
      continue;
    }
    const platform = platformForPackage(result);
    const build = result.build || {};
    const packageTargets =
      build.package_format === "rpm"
        ? RPM_PLATFORM_IDS.map((id) => platforms.get(id))
        : [platforms.get(platform)];
    for (const packageTarget of packageTargets.filter(Boolean)) {
      packageTarget.packages.push({
        format: String(build.package_format || "package").toUpperCase(),
        channel: build.channel || "unknown",
        version: build.version || build.package_version || "unknown",
        commit: short(build.source_commit || result.source_commit),
        provenance: result.package?.provenance || "",
      });
    }
    if (build.version) versions.add(`${build.channel || "release"} ${build.version}`);
    if (build.source_commit || result.source_commit)
      commits.add(short(build.source_commit || result.source_commit));
    const packageCounts = checkCounts(packageValidation(result));
    passedChecks += packageCounts.passed;
    totalChecks += packageCounts.total;
    for (const checkpoint of imageEntries(result)) {
      const image = checkpoint.result || checkpoint;
      const imageTarget = platforms.get(image.distribution || checkpoint.distribution);
      if (!imageTarget) continue;
      const imageCounts = checkCounts(
        image.container_validation || checkpoint.container_validation,
      );
      passedChecks += imageCounts.passed;
      totalChecks += imageCounts.total;
      imageTarget.images.push({
        image: image.image || "unknown image",
        digest: image.digest || "",
        package_candidate: image.package_candidate || checkpoint.package_candidate || "",
        base_image: image.base_image || checkpoint.base_image || "",
        base_image_digest: image.base_image_digest || "",
        version: image.version || checkpoint.version || "unknown",
        channel: image.channel || build.channel || "unknown",
        url: imageUrl(image.image),
      });
    }
    for (const failure of result.image_failures || []) {
      const failureTarget = platforms.get(failure.distribution);
      (failureTarget || platforms.get("centos-stream")).failures.push(
        `${failure.distribution}: ${failure.error || "image target failed"}`,
      );
    }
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
