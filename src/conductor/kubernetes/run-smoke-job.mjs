import prepareSmokeJob from "./smoke/prepare-job.mjs";
import waitForSmokeJob from "./smoke/wait-job.mjs";
import collectSmokeJobResult from "./smoke/collect-result.mjs";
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
  sleep,
  now,
  timeoutMs,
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
    await waitForSmokeJob({ request, jobUrl, signal, sleep, timeoutMs, now });
  } catch (error) {
    failure = error;
  }
  try {
    validation = await collectSmokeJobResult({
      request,
      namespace,
      name,
      lane,
      runId,
      resultFile,
      readFile,
      signal,
      log,
      readResult: !failure,
    });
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
