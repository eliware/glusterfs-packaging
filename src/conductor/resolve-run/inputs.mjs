import createCheckpointMatchers from "./checkpoints.mjs";
import resolveUpstreamInputs from "./upstream.mjs";
import resolveRunBaseImages from "./base-images.mjs";
import selectRunLanes from "./lanes.mjs";

export default async function resolveConductorRunInputs({
  env,
  log,
  retryUpstream,
  run,
  checkGitHubRateLimit,
  checkDockerHubPreflight,
  resolveBaseImageDigests,
  dockerAuthFile,
  isDockerHubReference,
  defaultBaseImages,
  assertFloatingBaseImageReferences,
  dateStamp,
  buildLanes,
  force,
  packageCheckpointInputsMatch,
  isImageCheckpointValid,
}) {
  const { stableTag, sourceCommit, rollingCommit } = await resolveUpstreamInputs({
    retryUpstream,
    run,
    checkGitHubRateLimit,
    log,
  });
  const { baseImages, baseImageDigests } = await resolveRunBaseImages({
    env,
    log,
    defaultBaseImages,
    assertFloatingBaseImageReferences,
    checkDockerHubPreflight,
    resolveBaseImageDigests,
    run,
    retryUpstream,
    dockerAuthFile,
    isDockerHubReference,
  });
  const inputs = {
    stableTag,
    sourceCommit,
    rollingCommit,
    baseImages,
    baseImageDigests,
    checked: new Date().toISOString(),
  };
  const lanes = selectRunLanes({
    env,
    dateStamp,
    buildLanes,
    stableTag,
    sourceCommit,
    rollingCommit,
    log,
  });
  for (const lane of lanes) {
    const variable =
      lane.format === "rpm"
        ? "RPM_BUILDER_IMAGE"
        : lane.distribution === "ubuntu"
          ? "UBUNTU_BUILDER_IMAGE"
          : "DEBIAN_BUILDER_IMAGE";
    lane.builderImage = env(variable, "");
  }
  const baseImageReference = (lane) => baseImages[lane.baseKey];
  const baseDigest = (lane) => baseImageDigests[lane.baseKey];
  const { packageInputsMatch, imageInputsMatch } = createCheckpointMatchers({
    force,
    packageCheckpointInputsMatch,
    isImageCheckpointValid,
    baseImages,
    baseImageDigests,
  });
  return {
    inputs,
    lanes,
    baseImages,
    baseImageDigests,
    baseImageReference,
    baseDigest,
    packageInputsMatch,
    imageInputsMatch,
  };
}
