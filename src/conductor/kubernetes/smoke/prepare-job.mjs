import path from "node:path";
import createSmokeJob from "./job.mjs";
import createSmokeJobIdentity from "./job/identity.mjs";
import readSmokeJobEnvironment from "./environment.mjs";

export default async function prepareSmokeJob({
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
}) {
  const {
    namespace,
    pvcName,
    workspacePvcSubPath,
    resultPvcSubPath,
    fuseDeviceName,
    nodeSelector,
  } = readSmokeJobEnvironment(environment);
  const candidateRelative = path.relative(workspaceRoot, candidateDir).split(path.sep).join("/");
  const identity = createSmokeJobIdentity({
    runId,
    lane,
    stage,
    requestId,
    attempt,
    candidateDigest,
  });
  const resultRelative = path.posix.join(
    runId,
    lane.id,
    requestId,
    String(attempt),
    identity.distribution,
    stage,
    identity.key,
  );
  const resultFile = path.join(smokeResultRoot, ...resultRelative.split("/"), "validation.json");
  const body = createSmokeJob({
    name: identity.name,
    namespace,
    requestId,
    attempt,
    runId,
    lane,
    stage,
    candidateDigest,
    identityKey: identity.key,
    candidateRelative,
    resultRelative,
    workspacePvcSubPath,
    resultPvcSubPath,
    pvcName,
    fuseDeviceName,
    image,
    nodeSelector,
    imagePullSecret: environment.CONDUCTOR_SMOKE_IMAGE_PULL_SECRET,
    command,
    args,
    extraEnv,
  });
  await mkdir(path.dirname(resultFile), { recursive: true });
  const collectionUrl = `/apis/batch/v1/namespaces/${encodeURIComponent(namespace)}/jobs`;
  return {
    namespace,
    name: identity.name,
    identity,
    body,
    collectionUrl,
    jobUrl: `${collectionUrl}/${encodeURIComponent(identity.name)}`,
    resultFile,
  };
}
