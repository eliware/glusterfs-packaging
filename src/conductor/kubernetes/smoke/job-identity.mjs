function jobName(runId, lane, stage, requestId) {
  return `gluster-smoke-${runId}-${lane.id}-${stage}-${requestId.slice(0, 8)}`
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]/g, "-")
    .replaceAll(/-+/g, "-")
    .slice(0, 63)
    .replace(/-+$/, "");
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
