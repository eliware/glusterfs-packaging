import prepareSmokeJob from "./smoke/prepare-job.mjs";
import readSmokeJobLogs from "./read-smoke-job-logs.mjs";
import sleepOrAbort from "./sleep-or-abort.mjs";
async function waitForJob({ request, jobUrl, signal, sleep, timeoutMs, now }) {
  const started = now();
  while (now() - started < timeoutMs) {
    if (signal?.aborted) throw signal.reason || new Error("smoke Job was cancelled");
    const job = await request(jobUrl, { signal });
    if ((job.status?.succeeded || 0) > 0) return job;
    if (
      (job.status?.failed || 0) > 0 ||
      job.status?.conditions?.some((item) => item.type === "Failed")
    )
      throw new Error("smoke Job failed");
    await sleep(2_000, signal);
  }
  throw new Error("smoke Job timed out");
}
export default async function runKubernetesSmokeJob({
  request,
  environment,
  lane,
  runId,
  requestId,
  candidateDigest,
  candidateDir,
  workspaceRoot,
  smokeResultRoot,
  image,
  stage = "smoke-1",
  command,
  args,
  extraEnv,
  readFile,
  mkdir,
  sleep = sleepOrAbort,
  now = Date.now,
  timeoutMs = 2_400_000,
  log = console.warn,
  signal,
}) {
  const prepared = await prepareSmokeJob({
    environment,
    lane,
    runId,
    requestId,
    candidateDigest,
    candidateDir,
    workspaceRoot,
    smokeResultRoot,
    image,
    stage,
    command,
    args,
    extraEnv,
    mkdir,
  });
  const { identity, name, namespace, body, collectionUrl, jobUrl, resultFile } = prepared;
  let failure;
  let validation;
  let deleteJob = false;
  try {
    try {
      await request(collectionUrl, { method: "POST", body, signal });
      deleteJob = true;
    } catch (createError) {
      let existing;
      try {
        existing = await request(jobUrl, { signal });
      } catch {
        throw createError;
      }
      if (!identity.matches(existing))
        throw new Error("existing smoke Job does not match the requested candidate", {
          cause: createError,
        });
      deleteJob = true;
      log(`[conductor] resuming smoke Job ${name}`);
    }
    await waitForJob({ request, jobUrl, signal, sleep, timeoutMs, now });
  } catch (error) {
    failure = error;
  }
  try {
    const output = await readSmokeJobLogs({ request, namespace, name, signal });
    if (output) log(`[conductor] ${lane.id} smoke Job ${name}: ${output}`);
    if (!failure) {
      validation = JSON.parse(await readFile(resultFile, { encoding: "utf8", signal }));
      if (validation.run_id !== runId)
        throw new Error("smoke result run ID does not match the request");
    }
  } catch (error) {
    failure ||= error;
  } finally {
    if (deleteJob) {
      try {
        await request(jobUrl, {
          method: "DELETE",
          body: {
            apiVersion: "v1",
            kind: "DeleteOptions",
            propagationPolicy: "Background",
          },
        });
      } catch (error) {
        failure ||= new Error("could not delete the privileged smoke Job", { cause: error });
      }
    }
  }
  if (!failure) return validation;
  throw new Error(`smoke Job ${name} did not complete`, { cause: failure });
}
