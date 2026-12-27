import { createHash } from "node:crypto";

function jobName(runId, lane, stage, requestId) {
  const value = `gluster-smoke-${runId}-${lane.id}-${stage}-${requestId}`
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]/g, "-")
    .replaceAll(/-+/g, "-");
  const fingerprint = createHash("sha256")
    .update(`${runId}\0${lane.id}\0${stage}\0${requestId}`)
    .digest("hex")
    .slice(0, 10);
  return `${value.slice(0, 52).replace(/-+$/, "")}-${fingerprint}`;
}

export default function createSmokeJobIdentity({ runId, lane, stage, requestId, candidateDigest }) {
  return {
    name: jobName(runId, lane, stage, requestId),
    matches(job) {
      const labels = job.metadata?.labels || {};
      const annotations = job.metadata?.annotations || {};
      return (
        labels["glusterfs.eliware.org/request-id"] === requestId &&
        labels["glusterfs.eliware.org/lane"] === lane.id &&
        labels["glusterfs.eliware.org/stage"] === stage &&
        annotations["glusterfs.eliware.org/candidate-digest"] === candidateDigest &&
        annotations["glusterfs.eliware.org/source-commit"] === lane.sourceCommit &&
        annotations["glusterfs.eliware.org/run-id"] === runId
      );
    },
  };
}
