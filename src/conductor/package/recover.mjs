import { isDeepStrictEqual } from "node:util";
import path from "node:path";

export default async function recoverPending({
  lane,
  checkpoint,
  packageCheckpoint,
  stateRoot,
  workspaceRoot,
  exists,
  readFile,
}) {
  const pending = checkpoint.package_candidate;
  const blocked = new Error(
    lane.id + " requires verified termination and no publication for the pending package build",
  );
  if (
    checkpoint.status !== "failed" ||
    packageCheckpoint ||
    checkpoint.pending_publication ||
    pending.build ||
    pending.validation ||
    pending.pending_publication ||
    Object.values(checkpoint.images || {}).some((image) => image.pending_publication) ||
    typeof pending.request_id !== "string" ||
    typeof pending.candidate_run_id !== "string" ||
    pending.lane_id !== lane.id ||
    !/^\d+$/.test(pending.request_id) ||
    !Number.isSafeInteger(pending.attempt) ||
    pending.attempt < 1 ||
    !/^\d+$/.test(pending.candidate_run_id) ||
    !/^[a-f0-9]{40}$/.test(pending.source_commit || "") ||
    !/^[a-f0-9]{40}$/.test(pending.conductor_revision || "")
  )
    throw blocked;
  const folder = path.join(workspaceRoot, pending.candidate_run_id, lane.id);
  const file = path.join(
    stateRoot,
    "recovery",
    pending.request_id + "-" + pending.attempt + ".json",
  );
  if ((await exists(folder)) || !(await exists(file))) throw blocked;
  const proof = JSON.parse(await readFile(file, "utf8"));
  const keys = [
    "lane_id",
    "request_id",
    "attempt",
    "candidate_run_id",
    "source_commit",
    "conductor_revision",
  ];
  if (
    !isDeepStrictEqual(proof.job, pending.job) ||
    proof.worker_terminated !== true ||
    proof.publication_started !== false ||
    proof.status !== "failed" ||
    keys.some((key) => proof[key] !== pending[key])
  )
    throw blocked;
  return {
    ...checkpoint,
    package_candidate: null,
    package_failures: [
      ...(checkpoint.package_failures || []),
      {
        ...pending,
        status: "package-build-failed",
        worker_terminated: true,
        publication_started: false,
      },
    ],
  };
}
