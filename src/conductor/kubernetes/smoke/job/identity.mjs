import { createHash } from "node:crypto";

function identityFields({ runId, lane, stage, requestId, attempt, candidateDigest }) {
  const distribution = lane.distributionId || lane.distribution || lane.id;
  if (!runId || !lane?.id || !requestId || !stage || !distribution || !lane.sourceCommit)
    throw new Error("smoke identity fields must be complete");
  if (![runId, lane.id, stage, distribution].every((value) => /^[a-z0-9._-]+$/i.test(value)))
    throw new Error("smoke identity path fields must use safe characters");
  if (!/^\d+$/.test(requestId) && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId))
    throw new Error("smoke request ID must be a decimal string or a legacy UUID");
  if (!/^[a-f0-9]{40}$/i.test(lane.sourceCommit))
    throw new Error("smoke source commit must be a full commit SHA");
  if (!Number.isSafeInteger(Number(attempt)) || Number(attempt) < 1)
    throw new Error("smoke attempt must be a positive integer");
  if (!/^sha256:[a-f0-9]{64}$/.test(candidateDigest || ""))
    throw new Error("smoke candidate digest must use SHA256");
  return {
    runId,
    laneId: lane.id,
    requestId,
    attempt: Number(attempt),
    distribution,
    stage,
    sourceCommit: lane.sourceCommit,
    candidateDigest,
  };
}

function jobName(fields) {
  const { runId, laneId, stage, requestId, attempt, distribution } = fields;
  const value = `gluster-smoke-${runId}-${laneId}-${stage}-${requestId}-${attempt}-${distribution}`
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]/g, "-")
    .replaceAll(/-+/g, "-");
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(fields))
    .digest("hex")
    .slice(0, 16);
  return { name: `${value.slice(0, 46).replace(/-+$/, "")}-${fingerprint}`, key: fingerprint };
}

export default function createSmokeJobIdentity(input) {
  const fields = identityFields(input);
  const { name, key } = jobName(fields);
  return {
    ...fields,
    name,
    key,
    matches(job) {
      const labels = job.metadata?.labels || {};
      const annotations = job.metadata?.annotations || {};
      return (
        labels["glusterfs.eliware.org/request-id"] === fields.requestId &&
        labels["glusterfs.eliware.org/lane"] === fields.laneId &&
        labels["glusterfs.eliware.org/stage"] === fields.stage &&
        labels["glusterfs.eliware.org/attempt"] === String(fields.attempt) &&
        labels["glusterfs.eliware.org/distribution"] === fields.distribution &&
        annotations["glusterfs.eliware.org/candidate-digest"] === fields.candidateDigest &&
        annotations["glusterfs.eliware.org/source-commit"] === fields.sourceCommit &&
        annotations["glusterfs.eliware.org/run-id"] === fields.runId &&
        annotations["glusterfs.eliware.org/request-id"] === fields.requestId &&
        annotations["glusterfs.eliware.org/lane"] === fields.laneId &&
        annotations["glusterfs.eliware.org/stage"] === fields.stage &&
        annotations["glusterfs.eliware.org/attempt"] === String(fields.attempt) &&
        annotations["glusterfs.eliware.org/distribution"] === fields.distribution &&
        annotations["glusterfs.eliware.org/identity-key"] === key
      );
    },
  };
}
