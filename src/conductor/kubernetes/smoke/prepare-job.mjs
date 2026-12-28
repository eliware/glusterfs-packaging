import path from "node:path";
import createSmokeJob from "./job.mjs";
import createSmokeJobIdentity from "./job/identity.mjs";
import readSmokeJobEnvironment from "./environment.mjs";

export default async function prepareSmokeJob({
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
}) {
  const { namespace, pvcName, workspacePvcSubPath, resultPvcSubPath, nodeSelector } =
    readSmokeJobEnvironment(environment);
  const candidateRelative = path.relative(workspaceRoot, candidateDir).split(path.sep).join("/");
  const resultRelative = path.posix.join(runId, lane.id, `${requestId}-${stage}`);
  const resultFile = path.join(smokeResultRoot, ...resultRelative.split("/"), "validation.json");
  const identity = createSmokeJobIdentity({ runId, lane, stage, requestId, candidateDigest });
  const body = createSmokeJob({
    name: identity.name,
    namespace,
    requestId,
    runId,
    lane,
    stage,
    candidateDigest,
    candidateRelative,
    resultRelative,
    workspacePvcSubPath,
    resultPvcSubPath,
    pvcName,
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
