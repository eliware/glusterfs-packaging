import exchange from "../package/jobs/exchange.mjs";
import readCandidate from "../package/read-candidate.mjs";
import recoverPending from "../package/recover.mjs";
import path from "node:path";

export default async function prepareLanePackage(options) {
  const {
    lane,
    previousCheckpoint,
    stageCheckpoint,
    saveStageCheckpoint,
    force,
    noRebuild,
    workspaceRoot,
    runId,
    publishedPackage,
    exists,
    tempDir,
    writeFile,
    log,
    attachPublishedPackageCheckpoint,
    buildLocalPackage,
    dryRun,
    assertValidationRecord,
  } = options;
  const verify = options.verifyStorage ?? exchange;
  if (!dryRun) verify(options);
  let checkpoint = stageCheckpoint || previousCheckpoint;
  const packageCheckpoint = await publishedPackage(lane, checkpoint);
  if (checkpoint.package_candidate?.status === "package-build-pending") {
    checkpoint = await recoverPending({ ...options, checkpoint, packageCheckpoint });
    if (!dryRun) {
      verify(options);
      await saveStageCheckpoint(lane, checkpoint);
    }
  }
  const pendingPackage = checkpoint.package_candidate;
  const pendingCandidate = /^[A-Za-z0-9_-]+$/.test(pendingPackage?.candidate_run_id || "")
    ? path.join(workspaceRoot, pendingPackage.candidate_run_id, lane.id)
    : null;
  const workflowPending = pendingPackage?.status === "package-workflow-pending";
  const pendingWorkflowCompatible =
    workflowPending &&
    !packageCheckpoint &&
    !force &&
    pendingPackage.source_commit === lane.sourceCommit &&
    pendingPackage.candidate_dir === pendingCandidate &&
    pendingCandidate;
  if (
    workflowPending &&
    !force &&
    pendingPackage.source_commit === lane.sourceCommit &&
    !pendingWorkflowCompatible
  )
    throw new Error(`${lane.id}: pending package workflow state is incompatible with this lane`);
  const pendingPackageValid =
    !packageCheckpoint &&
    !force &&
    (pendingWorkflowCompatible ||
      ["smoke1-passed", "smoke2-pending", "smoke2-passed"].includes(pendingPackage?.status)) &&
    pendingPackage.source_commit === lane.sourceCommit &&
    pendingCandidate &&
    !checkpoint.pending_publication &&
    !pendingPackage.pending_publication &&
    (pendingPackage.candidate_dir === pendingCandidate ||
      (pendingPackage.candidate_dir === undefined &&
        pendingPackage.status === "smoke2-passed" &&
        ["buildkit", "kubernetes"].includes(pendingPackage.build?.build?.provider))) &&
    (workflowPending || (await exists(path.join(pendingCandidate, "result.json"))));
  if (pendingPackage?.build && !pendingPackageValid)
    throw new Error("Unresolved package publication requires recovery");
  const buildFields = (candidate, candidateRunId) => ({
    channel: lane.channel === "preview" ? "rolling" : "stable",
    source_ref: lane.sourceRef,
    source_commit: lane.sourceCommit,
    gluster_version: lane.version,
    package_version: lane.packageVersion,
    candidate_id: `${lane.id}-${lane.version}`,
    workspace_dir: path.join(workspaceRoot, "workspaces", lane.id),
    candidate_dir: candidate,
    conductor_run_id: candidateRunId,
    ...(lane.format === "deb" ? { target_os: lane.distribution, deb_suite: lane.suite } : {}),
  });
  let result;
  let smoke;
  let candidate;
  let validationFile;
  let validationTemp;
  let smoke2 = [];
  if (packageCheckpoint) {
    checkpoint = attachPublishedPackageCheckpoint(checkpoint, packageCheckpoint);
    delete checkpoint.package_candidate;
    result = packageCheckpoint.build || {};
    smoke = packageCheckpoint.validation;
    smoke2 = packageCheckpoint.smoke2 || [];
    validationTemp = await tempDir("gluster-validation-");
    validationFile = path.join(validationTemp, "validation.json");
    await writeFile(validationFile, JSON.stringify(smoke, null, 2) + "\n");
    log(`${lane.id}: package skipped`, "checkpoint valid");
  } else if (pendingPackageValid) {
    candidate = pendingCandidate;
    if (workflowPending) {
      result = await buildLocalPackage(
        lane,
        buildFields(candidate, pendingPackage.candidate_run_id),
        pendingPackage,
      );
      smoke = result.validation;
      if (!smoke) throw new Error(`${lane.id}: resumed package workflow has no Smoke-1 result`);
      assertValidationRecord(smoke, { coreField: "package_core", label: `${lane.id} package` });
      validationFile = path.join(candidate, "validation.json");
      await writeFile(validationFile, JSON.stringify(smoke, null, 2) + "\n");
      log(
        `${lane.id}: package build resumed`,
        `request=${pendingPackage.request_id || pendingPackage.workflow_request_id || "new"}`,
      );
    } else {
      result = await readCandidate({ ...options, candidate, pendingPackage });
      smoke = pendingPackage.validation;
      smoke2 = pendingPackage.smoke2 || [];
      validationFile = path.join(candidate, "validation.json");
      log(`${lane.id}: package build skipped`, "resuming after smoke-2");
    }
  } else {
    if (noRebuild) throw new Error(`${lane.id}: checkpoint invalid and --no-rebuild is set`);
    log(`${lane.id}: queued`, `source=${lane.sourceRef} commit=${lane.sourceCommit.slice(0, 12)}`);
    candidate = path.join(workspaceRoot, runId, lane.id);
    const fields = buildFields(candidate, runId);
    result = await buildLocalPackage(lane, fields);
    log(`${lane.id}: package build passed`, `candidate=${candidate}`);
    smoke = dryRun ? { dry_run: true, internal: true } : result.validation;
    if (!smoke) throw new Error(`${lane.id}: no package smoke-test result was returned`);
    if (!dryRun)
      assertValidationRecord(smoke, { coreField: "package_core", label: `${lane.id} package` });
    if (result.validation) log(`${lane.id}: internal package smoke test passed`);
    validationFile = path.join(candidate, "validation.json");
    if (!dryRun) await writeFile(validationFile, JSON.stringify(smoke, null, 2) + "\n");
  }
  return {
    checkpoint,
    packageCheckpoint,
    result,
    smoke,
    candidate,
    validationFile,
    validationTemp,
    smoke2,
  };
}
