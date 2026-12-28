import path from "node:path";

export default function createImageBuildPaths({ workspaceRoot, runId, lane, requestId, attempt }) {
  const root = path.join(workspaceRoot, runId, lane, "image");
  return {
    output: path.join(root, "exports", `${requestId}-${attempt}.oci.tar`),
    contextRoot: path.join(root, "contexts", requestId, String(attempt)),
    proofDirectory: path.join(root, "proofs", requestId, String(attempt)),
  };
}
