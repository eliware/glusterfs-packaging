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
  const results = [];
  for (const lane of lanes) {
    try {
      if (lane.upstreamError) throw lane.upstreamError;
      results.push({ status: "fulfilled", value: await runLane(lane) });
    } catch (reason) {
      results.push({ status: "rejected", reason });
    }
  }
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
