export default async function collectConductorResults({
  lanes,
  runLane,
  publicationQueue,
  publicationErrors,
  dryRun,
  runId,
  inputs,
  NoOpRun,
  log,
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
  return results;
}
