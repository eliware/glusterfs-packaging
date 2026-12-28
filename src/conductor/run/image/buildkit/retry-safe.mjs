import createImageBuildPaths from "./paths.mjs";

export default async function isImageBuildRetrySafe(
  previous,
  { workspaceRoot, runId, lane, exists },
) {
  const paths = createImageBuildPaths({
    workspaceRoot,
    runId,
    lane,
    requestId: previous.request_id,
    attempt: previous.attempt,
  });
  return !(await exists(paths.output)) && !(await exists(paths.proofDirectory));
}
