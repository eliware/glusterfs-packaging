import path from "node:path";

export default function createSmokeCandidatePath({ workspaceRoot, runId, identity }) {
  return path.join(
    workspaceRoot,
    "isolated-smoke",
    runId,
    identity.laneId,
    identity.requestId,
    String(identity.attempt),
    identity.target,
    identity.stage,
  );
}
