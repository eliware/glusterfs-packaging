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
        status: "package-workflow-pending",
        source_commit: lane.sourceCommit,
        candidate_run_id: pending.conductorRunId,
        workflow_request_id: pending.requestId,
        workflow_file: pending.workflow,
        workflow_revision: pending.workflowRevision,
        conductor_revision: pending.conductorRevision,
        builder_image: pending.builderImage,
        lane_id: lane.id,
        channel: lane.channel,
        source_ref: lane.sourceRef,
        candidate_dir: pending.candidateDir,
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
        workflow_request_id: completed.requestId,
        workflow_file: completed.workflow,
        workflow_revision: completed.workflowRevision,
        conductor_revision: completed.conductorRevision,
        candidate_dir: completed.candidateDir,
        validation: completed.validation,
        build: completed.result,
        smoke2: [],
      },
    });
  return {
    recordPendingWorkflow: savePending,
    clearPendingWorkflow: clearPending,
    recordSmokePassed: saveSmokePassed,
  };
}
