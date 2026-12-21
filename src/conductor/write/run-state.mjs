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
    else {
      const error = result.reason?.stack || String(result.reason);
      log(`${lane.id}: failed`, error.split("\n", 1)[0]);
      await notifyFailure(`${lane.id} failed`, result.reason, [{ name: "Run", value: runId }]);
      checkpoints[lane.id] = {
        ...stageCheckpoints.get(lane.id),
        ...previous.checkpoints[lane.id],
        status: "failed",
        failed_at: new Date().toISOString(),
        error,
        source_commit: lane.sourceCommit,
        base_image: baseImageReference(lane),
        base_image_digest: baseDigest(lane),
      };
    }
  }
  const next = {
    metadata_version: metadataVersion,
    schema: 1,
    run_id: runId,
    inputs,
    checkpoints,
    runs: [
      ...(previous.runs || []),
      {
        run_id: runId,
        completed_at: new Date().toISOString(),
        results: results.map((result) =>
          result.status === "fulfilled"
            ? result.value
            : { status: "failed", error: String(result.reason) },
        ),
      },
    ].slice(-30),
  };
  const publicState = createPublicState(next);
  if (!dryRun) await atomicWrite(stateFile, JSON.stringify(publicState, null, 2) + "\n");
  return { results, next: publicState };
}
import createPublicState from "../public-state.mjs";
