import path from "node:path";
import prepareSmokeJob from "./smoke/prepare-job.mjs";
import waitForSmokeJob from "./smoke/wait-job.mjs";
import collectSmokeJobResult from "./smoke/result.mjs";
import createSmokeRequestWithTimeout from "./smoke/request-timeout.mjs";
import cleanupSmokeJob from "./smoke/job/cleanup.mjs";
export default async function runKubernetesSmokeJob({
  request,
  environment,
  lane,
  runId,
  requestId,
  attempt,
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
  rm,
  sleep,
  now,
  captureLogs,
  timeoutMs,
  apiTimeoutMs = 30_000,
  log = console.warn,
  signal,
}) {
  const prepared = await prepareSmokeJob({
    environment,
    lane,
    runId,
    requestId,
    attempt,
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
  const requestWithTimeout = createSmokeRequestWithTimeout(request, apiTimeoutMs);
  let failure;
  let validation;
  let deleteJob = false;
  try {
    try {
      await requestWithTimeout(collectionUrl, { method: "POST", body, signal });
      deleteJob = true;
    } catch (createError) {
      let existing;
      try {
        existing = await requestWithTimeout(jobUrl, { signal });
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
    await waitForSmokeJob({
      request: requestWithTimeout,
      jobUrl,
      signal,
      sleep,
      timeoutMs,
      now,
    });
  } catch (error) {
    failure = error;
  }
  try {
    validation = await collectSmokeJobResult({
      request: requestWithTimeout,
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
      readResult: !failure,
    });
  } catch (error) {
    failure ||= error;
  } finally {
    try {
      await cleanupSmokeJob({ deleteJob, signal, request: requestWithTimeout, jobUrl });
    } catch (error) {
      failure = error;
    }
    if (failure) {
      try {
        await rm(path.dirname(resultFile), { recursive: true, force: true });
      } catch (error) {
        failure ||= error;
      }
    }
  }
  if (!failure) return validation;
  throw Object.assign(new Error(`smoke Job ${name} did not complete`, { cause: failure }), {
    terminalSmokeFailure: failure.terminalSmokeFailure === true,
  });
}
