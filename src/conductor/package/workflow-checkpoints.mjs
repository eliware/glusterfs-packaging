import nextAttempt from "./next-attempt.mjs";
export default function createPackageWorkflowCheckpoints({
  lane,
  stageCheckpoints,
  previous,
  save,
}) {
  const current = () => stageCheckpoints.get(lane.id) || previous?.checkpoints?.[lane.id] || {};
  const savePending = async (pending) =>
    save(lane, {
      ...current(),
      package_candidate: {
        status: "package-build-pending",
        source_commit: lane.sourceCommit,
        candidate_run_id: pending.fields.conductor_run_id,
        request_id: pending.requestId,
        attempt: pending.attempt,
        conductor_revision: pending.conductorRevision,
        builder_image: pending.builderImage,
        job: pending.job,
        lane_id: lane.id,
        channel: lane.channel,
        source_ref: lane.sourceRef,
        candidate_dir: pending.fields.candidate_dir,
        gluster_version: lane.version,
        package_version: lane.packageVersion,
        distribution: lane.distribution,
        suite: lane.suite || "",
      },
    });
  const clearPending = async () => {
    const checkpoint = { ...current() };
    delete checkpoint.package_candidate;
    await save(lane, checkpoint);
  };
  const saveSmokePassed = async (completed) =>
    save(lane, {
      ...current(),
      package_candidate: {
        status: "smoke1-passed",
        source_commit: lane.sourceCommit,
        candidate_run_id: completed.conductorRunId,
        request_id: completed.requestId,
        attempt: completed.attempt,
        conductor_revision: completed.conductorRevision,
        candidate_dir: completed.candidateDir,
        validation: completed.validation,
        build: completed.result,
        smoke2: [],
      },
    });
  return {
    nextPackageAttempt: () => nextAttempt(lane, current()),
    recordPendingBuild: savePending,
    recordFailedBuild: async ({
      requestId,
      attempt,
      conductorRevision,
      fields,
      stage = "build",
    }) => {
      const state = current();
      const pending = state.package_candidate;
      if (
        pending?.status !== "package-build-pending" ||
        pending.request_id !== requestId ||
        pending.attempt !== attempt ||
        pending.conductor_revision !== conductorRevision ||
        pending.candidate_run_id !== fields.conductor_run_id ||
        pending.lane_id !== lane.id ||
        pending.source_commit !== lane.sourceCommit ||
        state.pending_publication
      )
        return;
      await save(lane, {
        ...state,
        package_candidate: null,
        package_failures: [
          ...(state.package_failures || []),
          {
            ...pending,
            stage,
            status: "package-build-failed",
            worker_terminated: true,
            publication_started: false,
          },
        ],
      });
    },
    clearPendingBuild: clearPending,
    recordPendingWorkflow: savePending,
    clearPendingWorkflow: clearPending,
    recordSmokePassed: saveSmokePassed,
  };
}
