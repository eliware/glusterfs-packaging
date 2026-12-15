import path from "node:path";

export default async function prepareLanePackage({
  lane,
  previousCheckpoint,
  stageCheckpoint,
  force,
  noRebuild,
  workspaceRoot,
  runId,
  publishedPackage,
  exists,
  readFile,
  tempDir,
  writeFile,
  log,
  attachPublishedPackageCheckpoint,
  buildLocalPackage,
  dryRun,
  assertValidationRecord,
}) {
  let checkpoint = stageCheckpoint || previousCheckpoint;
  const packageCheckpoint = await publishedPackage(lane, checkpoint);
  const pendingPackage = checkpoint.package_candidate;
  const pendingCandidate = /^[A-Za-z0-9_-]+$/.test(pendingPackage?.candidate_run_id || "")
    ? path.join(workspaceRoot, pendingPackage.candidate_run_id, lane.id)
    : null;
  const pendingPackageValid =
    !packageCheckpoint &&
    !force &&
    ["smoke2-pending", "smoke2-passed"].includes(pendingPackage?.status) &&
    pendingPackage.source_commit === lane.sourceCommit &&
    pendingCandidate &&
    (await exists(path.join(pendingCandidate, "result.json")));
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
    result = JSON.parse(await readFile(path.join(candidate, "result.json"), "utf8"));
    smoke = pendingPackage.validation;
    smoke2 = pendingPackage.smoke2 || [];
    validationFile = path.join(candidate, "validation.json");
    log(`${lane.id}: package build skipped`, "resuming after smoke-2");
  } else {
    if (noRebuild) throw new Error(`${lane.id}: checkpoint invalid and --no-rebuild is set`);
    log(`${lane.id}: queued`, `source=${lane.sourceRef} commit=${lane.sourceCommit.slice(0, 12)}`);
    candidate = path.join(workspaceRoot, runId, lane.id);
    const fields = {
      channel: lane.channel === "preview" ? "rolling" : "stable",
      source_ref: lane.sourceRef,
      source_commit: lane.sourceCommit,
      gluster_version: lane.version,
      package_version: lane.packageVersion,
      candidate_id: `${lane.id}-${lane.version}`,
      workspace_dir: path.join(workspaceRoot, "workspaces", lane.id),
      candidate_dir: candidate,
      conductor_run_id: runId,
      ...(lane.format === "deb" ? { target_os: lane.distribution, deb_suite: lane.suite } : {}),
    };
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
