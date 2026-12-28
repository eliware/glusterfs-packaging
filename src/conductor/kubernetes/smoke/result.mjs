import readSmokeJobLogs from "../read-smoke-job-logs.mjs";

export default async function collectSmokeJobResult({
  request,
  namespace,
  name,
  lane,
  runId,
  identity,
  resultFile,
  readFile,
  signal,
  log,
  captureLogs,
  readResult = true,
}) {
  let output;
  try {
    output = await readSmokeJobLogs({
      request,
      namespace,
      name,
      signal: readResult ? signal : undefined,
    });
    if (output) log(`[conductor] ${lane.id} smoke Job ${name}: ${output}`);
  } catch (error) {
    if (captureLogs || signal?.aborted) throw error;
    log(`[conductor] ${lane.id} smoke Job ${name} log retrieval failed: ${error.message}`);
  }
  if (!readResult) return undefined;
  const validation = JSON.parse(await readFile(resultFile, { encoding: "utf8", signal }));
  const expected = {
    run_id: runId,
    lane: identity.laneId,
    request_id: identity.requestId,
    attempt: identity.attempt,
    distribution: identity.distribution,
    stage: identity.stage,
    source_commit: identity.sourceCommit,
    candidate_digest: identity.candidateDigest,
  };
  for (const [field, value] of Object.entries(expected))
    if (validation[field] !== value)
      throw new Error(`smoke result ${field} does not match the request`);
  return captureLogs ? { output, validation } : validation;
}
