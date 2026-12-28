import recordLaneFailures from "./lane-failures.mjs";
import writeConductorState from "./state.mjs";
import collectConductorResults from "./results.mjs";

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
  const results = await collectConductorResults({
    lanes,
    runLane,
    publicationQueue,
    publicationErrors,
    dryRun,
    runId,
    inputs,
    NoOpRun,
    log,
  });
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
