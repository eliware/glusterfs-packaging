import createCheckpointMatchers from "./checkpoints.mjs";
import resolveUpstreamInputs from "./upstream.mjs";

import selectRunLanes from "./lanes.mjs";
import assignLaneBuilders from "./builders.mjs";

export default async function resolveConductorRunInputs({
  env,
  log,
  retryUpstream,
  run,
  checkGitHubRateLimit,
  previous,
  dateStamp,
  buildLanes,
  force,
  packageCheckpointInputsMatch,
}) {
  const { stableTag, sourceCommit, rollingCommit } = await resolveUpstreamInputs({
    retryUpstream,
    run,
    checkGitHubRateLimit,
    log,
  });
  const baseImages = {},
    baseImageDigests = {};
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
  baseImages.centos = lanes[0].builderImage.split("@")[0];
  baseImageDigests.centos = lanes[0].builderImage.split("@")[1];
  const baseImageReference = (lane) => baseImages[lane.baseKey];
  const baseDigest = (lane) => baseImageDigests[lane.baseKey];
  const { packageInputsMatch } = createCheckpointMatchers({
    force,
    packageCheckpointInputsMatch,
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
  };
}
