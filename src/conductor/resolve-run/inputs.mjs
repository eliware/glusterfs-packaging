import createCheckpointMatchers from "./checkpoints.mjs";
import resolveUpstreamInputs from "./upstream.mjs";

import selectRunLanes from "./lanes.mjs";
import assignLaneBuilders from "./builders.mjs";

export default async function resolveConductorRunInputs({
  env,
  dryRun,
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
  const selected = env("CONDUCTOR_LANES", "epel10-stable,epel10-rolling")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (!selected.some((id) => ["epel10-stable", "epel10-rolling"].includes(id)))
    throw new Error("no conductor lanes selected");
  const { stableTag, sourceCommit, rollingCommit, failures } = await resolveUpstreamInputs({
    selected,
    retryUpstream,
    run,
    checkGitHubRateLimit,
    log,
  });
  const preflight = dryRun && env("CONDUCTOR_SERVICE_CHILD", "") === "1";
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
  for (const lane of lanes) {
    if (failures.has(lane.id)) lane.upstreamError = failures.get(lane.id);
  }
  if (preflight) {
    for (const id of failures.keys()) log("source unavailable during preflight", id);
    for (let i = lanes.length - 1; i >= 0; i--) if (failures.has(lanes[i].id)) lanes.splice(i, 1);
  }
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
