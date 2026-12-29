import createCheckpointMatchers from "./checkpoints.mjs";
import resolveUpstreamInputs from "./upstream.mjs";
import resolveRunBaseImages from "./base-images.mjs";
import selectRunLanes from "./lanes.mjs";
import assignLaneBuilders from "./builders.mjs";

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
  previous,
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
  const images = await resolveRunBaseImages({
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
  const { baseImages, baseImageDigests } = images;
  const inputs = {
    stableTag,
    sourceCommit,
    rollingCommit,
    baseImages,
    baseImageDigests,
    checked: new Date().toISOString(),
  };
  const lanes = assignLaneBuilders(
    selectRunLanes({
      previous,
      env,
      dateStamp,
      buildLanes,
      stableTag,
      sourceCommit,
      rollingCommit,
      log,
    }),
    env,
  );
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
    ...images,
    baseImageReference,
    baseDigest,
    packageInputsMatch,
    imageInputsMatch,
  };
}
