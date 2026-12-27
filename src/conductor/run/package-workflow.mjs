import { randomUUID as createUuid } from "node:crypto";
import path from "node:path";
import acceptWorkflowCandidate from "../package/accept-workflow-candidate.mjs";
import preparePackageWorkflow from "../package/prepare-workflow.mjs";
import { default as writeCandidateManifest } from "../../candidate-readiness/write.mjs";
import resolvePackageBuilder from "../package/builder.mjs";

export default async function runPackageWorkflow({
  lane,
  fields,
  actions,
  env,
  randomUUID = createUuid,
  mkdir,
  readdir,
  writeFile,
  readFile,
  runSmokePackage,
  refreshCandidateManifest = writeCandidateManifest,
  signal,
  pendingWorkflow,
  recordPendingWorkflow = async () => {},
  clearPendingWorkflow,
  recordSmokePassed = async () => {},
}) {
  const conductorRevision = env("CONDUCTOR_SOURCE_REVISION", "");
  if (!/^[a-f0-9]{40}$/.test(conductorRevision))
    throw new Error("CONDUCTOR_SOURCE_REVISION must be a full commit SHA");
  const workflowRef = env("CONDUCTOR_WORKFLOW_REF", "main");
  if (workflowRef !== "main") throw new Error("CONDUCTOR_WORKFLOW_REF must name protected main");
  const { workflow, builderImage } = resolvePackageBuilder({ lane, env });
  const inputs = {
    conductor_revision: conductorRevision,
    lane: lane.id,
    channel: lane.channel,
    source_ref: lane.sourceRef,
    source_commit: lane.sourceCommit,
    gluster_version: lane.version,
    package_version: lane.packageVersion,
    target_os: lane.distribution,
    deb_suite: lane.suite || "none",
    builder_image: builderImage,
  };
  const { requestId, workflowRevision } = await preparePackageWorkflow({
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
  });
  const run = await actions.waitForRun({
    workflow,
    requestId,
    workflowRevision,
    signal,
  });
  const downloaded = await actions.downloadArtifact({
    runId: run.id,
    name: `package-candidate-${requestId}`,
    signal,
  });
  const archiveDigest = await acceptWorkflowCandidate({
    downloaded,
    run,
    requestId,
    workflowRevision,
    conductorRevision,
    builderImage,
    lane,
    candidateDir: fields.candidate_dir,
    mkdir,
    readFile,
    writeFile,
    readdir,
  });
  const result = JSON.parse(await readFile(path.join(fields.candidate_dir, "result.json"), "utf8"));
  if (result.source_commit !== lane.sourceCommit)
    throw new Error("candidate result source commit does not match the request");
  if (result.builder_image !== builderImage)
    throw new Error("candidate result builder image does not match the request");
  const validation = await runSmokePackage({
    lane,
    runId: fields.conductor_run_id,
    requestId,
    candidateDigest: `sha256:${archiveDigest}`,
    candidateDir: fields.candidate_dir,
    builderImage,
  });
  result.validation = validation;
  result.smoke_stage = "smoke-1";
  await writeFile(
    path.join(fields.candidate_dir, "validation.json"),
    `${JSON.stringify(validation, null, 2)}\n`,
  );
  await writeFile(
    path.join(fields.candidate_dir, "result.json"),
    `${JSON.stringify(result, null, 2)}\n`,
  );
  await refreshCandidateManifest({
    candidateDir: fields.candidate_dir,
    packageDir: fields.candidate_dir,
  });
  await recordSmokePassed({
    requestId,
    workflow,
    workflowRevision,
    conductorRevision,
    lane,
    result,
    validation,
    candidateDir: fields.candidate_dir,
    conductorRunId: fields.conductor_run_id,
  });
  return {
    ...result,
    workflow_revision: workflowRevision,
    conductor_revision: conductorRevision,
    run_id: run.id,
    run_attempt: run.run_attempt,
    request_id: requestId,
    artifact_digest: `sha256:${archiveDigest}`,
    builder_image: builderImage,
  };
}
