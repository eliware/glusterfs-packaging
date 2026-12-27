const isCommit = (value) => /^[a-f0-9]{40}$/.test(value || "");
const isRequestId = (value) => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value || "");

function pendingIdentityMatches(
  pending,
  { lane, workflow, builderImage, fields, conductorRevision },
) {
  return (
    pending.status === "package-workflow-pending" &&
    pending.workflow_file === workflow &&
    pending.conductor_revision === conductorRevision &&
    pending.builder_image === builderImage &&
    pending.candidate_dir === fields.candidate_dir &&
    pending.candidate_run_id === fields.conductor_run_id &&
    pending.lane_id === lane.id &&
    pending.channel === lane.channel &&
    pending.source_ref === lane.sourceRef &&
    pending.source_commit === lane.sourceCommit &&
    pending.gluster_version === lane.version &&
    pending.package_version === lane.packageVersion &&
    pending.distribution === lane.distribution &&
    pending.suite === (lane.suite || "")
  );
}

export default async function preparePackageWorkflow({
  actions,
  workflow,
  workflowRef,
  inputs,
  lane,
  builderImage,
  fields,
  conductorRevision,
  pendingWorkflow,
  randomUUID,
  recordPendingWorkflow,
  clearPendingWorkflow,
  signal,
}) {
  if (pendingWorkflow) {
    if (
      !pendingIdentityMatches(pendingWorkflow, {
        lane,
        workflow,
        builderImage,
        fields,
        conductorRevision,
      })
    )
      throw new Error("pending package workflow state does not match the current request");
    if (!isCommit(pendingWorkflow.workflow_revision))
      throw new Error("pending package workflow has an invalid workflow revision");
    if (!isRequestId(pendingWorkflow.workflow_request_id))
      throw new Error("pending package workflow has an invalid request ID");
    return {
      requestId: pendingWorkflow.workflow_request_id,
      workflowRevision: pendingWorkflow.workflow_revision,
    };
  }
  const requestId = randomUUID();
  if (!isRequestId(requestId)) throw new Error("package workflow request ID must be a UUID");
  const workflowRevision = await actions.resolveWorkflowRevision(workflowRef, signal);
  const requestInputs = { ...inputs, request_id: requestId, workflow_revision: workflowRevision };
  await recordPendingWorkflow({
    requestId,
    workflow,
    workflowRevision,
    conductorRevision,
    builderImage,
    lane,
    candidateDir: fields.candidate_dir,
    conductorRunId: fields.conductor_run_id,
  });
  try {
    await actions.dispatch({ workflow, ref: workflowRef, inputs: requestInputs, signal });
  } catch (error) {
    if (error.definitivelyRejected) await clearPendingWorkflow();
    throw error;
  }
  return { requestId, workflowRevision };
}
