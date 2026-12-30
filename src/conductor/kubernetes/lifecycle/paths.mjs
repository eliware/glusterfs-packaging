import validateFields from "../smoke/validate-fields.mjs";
import path from "node:path";

export default function createSmokeCandidatePath({ workspaceRoot, runId, identity }) {
  validateFields(runId, identity.requestId, identity.laneId, identity.target, identity.stage);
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
