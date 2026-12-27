import recordLaneFailures from "./lane-failures.mjs";
import writeConductorState from "./state.mjs";

export default async function writeConductorRunState({
  lanes,
  runLane,
  publicationQueue,
  publicationErrors,
  dryRun,
  runId,
  inputs,
  previous,
  stageCheckpoints,
  baseImageReference,
  baseDigest,
  notifyFailure,
  log,
  NoOpRun,
  metadataVersion,
  stateFile,
  atomicWrite,
  now,
}) {
  const results = await Promise.allSettled(lanes.map(runLane));
  await publicationQueue;
  if (publicationErrors.length) {
    log("publication failures", publicationErrors.map(({ label }) => label).join(", "));
    process.exitCode = 1;
  }
  if (
    !dryRun &&
    !publicationErrors.length &&
    results.every((result) => result.status === "fulfilled" && !result.value.changed)
  )
    throw new NoOpRun(runId, inputs, results);
  const checkpoints = { ...previous.checkpoints };
  for (let index = 0; index < results.length; index += 1) {
    const result = results[index];
    const lane = lanes[index];
    if (result.status === "fulfilled") checkpoints[lane.id] = result.value;
  }
  await recordLaneFailures({
    lanes,
    results,
    checkpoints,
    stageCheckpoints,
    previous,
    runId,
    baseImageReference,
    baseDigest,
    notifyFailure,
    log,
    now,
  });
  const next = await writeConductorState({
    metadataVersion,
    runId,
    inputs,
    checkpoints,
    results,
    previous,
    dryRun,
    stateFile,
    atomicWrite,
    now,
  });
  return { results, next };
}
