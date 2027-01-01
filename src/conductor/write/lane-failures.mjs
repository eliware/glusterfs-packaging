export default async function recordLaneFailures({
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
  now = () => new Date(),
}) {
  for (let index = 0; index < results.length; index += 1) {
    const result = results[index];
    if (result.status === "fulfilled") continue;
    const lane = lanes[index];
    const error = "The lane failed. Check the private conductor logs.";
    log(`${lane.id}: failed`);
    await notifyFailure(`${lane.id} failed`, result.reason, [{ name: "Run", value: runId }]);
    checkpoints[lane.id] = {
      ...previous.checkpoints[lane.id],
      ...stageCheckpoints.get(lane.id),
      status: "failed",
      failed_at: now().toISOString(),
      error,
      source_commit: lane.sourceCommit,
      base_image: baseImageReference(lane),
      base_image_digest: baseDigest(lane),
    };
  }
}
