const PLATFORM_IDS = new Set(["centos-stream", "rocky", "alma", "oracle", "debian", "ubuntu"]);

export default function collectPlatformFailures(result) {
  if (!["published", "fulfilled", "partial"].includes(result.status)) {
    const lane = result.id || result.lane || "unknown lane";
    const platformId = lane.startsWith("epel") ? "centos-stream" : lane.split("-")[0];
    return [
      {
        platformId: PLATFORM_IDS.has(platformId) ? platformId : "centos-stream",
        message: result.error || "lane failed",
      },
    ];
  }
  return (result.image_failures || []).map((failure) => ({
    platformId: PLATFORM_IDS.has(failure.distribution) ? failure.distribution : "centos-stream",
    message: `${failure.distribution}: ${failure.error || "image target failed"}`,
  }));
}
