import path from "node:path";
import verifyLocalImageLabels from "./labels.mjs";
export default async function smokeTestLocalImage(config) {
  const smokeScript =
    config.packageFormat === "rpm"
      ? path.join(config.repoRoot, "bin/container-smoke.mjs")
      : path.join(config.repoRoot, "bin/container-smoke-deb.mjs");
  await config.loggedRun("node", [smokeScript], {
    env: {
      ...process.env,
      IMAGE_TAG: config.image,
      IMAGE: config.image,
      IMAGE_DISTRIBUTION: config.distribution,
      DISTRIBUTION: config.distribution,
      CONTAINER_VALIDATION_FILE: config.validationFile,
      CONTAINER_RUNTIME: config.runtime,
      CONDUCTOR_RUN_ID: config.conductorRunId,
    },
  });
  await verifyLocalImageLabels(config);
}
