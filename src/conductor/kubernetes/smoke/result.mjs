import readSmokeJobLogs from "../read-smoke-job-logs.mjs";

export default async function collectSmokeJobResult({
  request,
  namespace,
  name,
  lane,
  runId,
  resultFile,
  readFile,
  signal,
  log,
  captureLogs,
  readResult = true,
}) {
  try {
    const output = await readSmokeJobLogs({
      request,
      namespace,
      name,
      signal: readResult ? signal : undefined,
    });
    if (captureLogs) return output;
    if (output) log(`[conductor] ${lane.id} smoke Job ${name}: ${output}`);
  } catch (error) {
    if (captureLogs || signal?.aborted) throw error;
    log(`[conductor] ${lane.id} smoke Job ${name} log retrieval failed: ${error.message}`);
  }
  if (!readResult) return undefined;
  const validation = JSON.parse(await readFile(resultFile, { encoding: "utf8", signal }));
  if (validation.run_id !== runId)
    throw new Error("smoke result run ID does not match the request");
  return validation;
}
