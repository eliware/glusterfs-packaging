import path from "node:path";
import createSmokeJob from "./job.mjs";
import createSmokeJobIdentity from "./job-identity.mjs";

function required(environment, name) {
  const value = environment[name];
  if (!value) throw new Error(`${name} is required for isolated smoke Jobs`);
  return value;
}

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
  const namespace = encodeURIComponent(required(environment, "CONDUCTOR_SMOKE_NAMESPACE"));
  const pvcName = required(environment, "CONDUCTOR_SMOKE_PVC");
  const workspacePvcSubPath = required(environment, "CONDUCTOR_WORKSPACE_PVC_SUBPATH");
  const resultPvcSubPath = required(environment, "CONDUCTOR_SMOKE_RESULT_PVC_SUBPATH");
  let nodeSelector;
  try {
    nodeSelector = JSON.parse(required(environment, "CONDUCTOR_SMOKE_NODE_SELECTOR"));
  } catch {
    throw new Error("CONDUCTOR_SMOKE_NODE_SELECTOR must be a JSON object");
  }
  if (typeof nodeSelector !== "object" || Array.isArray(nodeSelector) || !nodeSelector)
    throw new Error("CONDUCTOR_SMOKE_NODE_SELECTOR must be a JSON object");
  const candidateRelative = path.relative(workspaceRoot, candidateDir).split(path.sep).join("/");
  const resultRelative = path.posix.join(runId, lane.id, `${requestId}-${stage}`);
  const resultFile = path.join(smokeResultRoot, ...resultRelative.split("/"), "validation.json");
  await mkdir(path.dirname(resultFile), { recursive: true });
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
  const collectionUrl = `/apis/batch/v1/namespaces/${namespace}/jobs`;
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
