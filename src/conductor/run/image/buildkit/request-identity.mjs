import isImageBuildRetrySafe from "./retry-safe.mjs";
import loadImageBuildIdentity from "./identity.mjs";

export default function createImageBuildIdentity({
  imageResultFile,
  runId,
  lane,
  distribution,
  fields,
  workspaceRoot,
  createRequestId,
  exists,
  readFile,
  writeFile,
}) {
  return loadImageBuildIdentity({
    file: `${imageResultFile}.request.json`,
    runId,
    lane: lane.id,
    distribution,
    input: fields,
    createRequestId,
    exists,
    readFile,
    writeFile,
    beforeRetry: (previous) => {
      return isImageBuildRetrySafe(previous, { workspaceRoot, runId, lane: lane.id, exists });
    },
  });
}
