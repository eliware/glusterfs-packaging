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
  readResult = true,
}) {
  const output = await readSmokeJobLogs({ request, namespace, name, signal });
  if (output) log(`[conductor] ${lane.id} smoke Job ${name}: ${output}`);
  if (!readResult) return undefined;
  const validation = JSON.parse(await readFile(resultFile, { encoding: "utf8", signal }));
  if (validation.run_id !== runId)
    throw new Error("smoke result run ID does not match the request");
  return validation;
}
