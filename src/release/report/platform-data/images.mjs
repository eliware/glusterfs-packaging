import imageRow from "../platform/image.mjs";
import countValidationChecks from "./validation.mjs";

const PLATFORM_IDS = new Set(["centos-stream", "rocky", "alma", "oracle", "debian", "ubuntu"]);

export default function collectPlatformImages(result) {
  const rows = [];
  let passed = 0;
  let total = 0;
  for (const checkpoint of Object.values(result.images || {})) {
    const image = checkpoint.result || checkpoint;
    const platformId = image.distribution || checkpoint.distribution;
    if (!PLATFORM_IDS.has(platformId)) continue;
    const counts = countValidationChecks(
      image.container_validation || checkpoint.container_validation,
    );
    passed += counts.passed;
    total += counts.total;
    rows.push({ platformId, row: imageRow(checkpoint, result.build || {}) });
  }
  return { rows, passed, total };
}
