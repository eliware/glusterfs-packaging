import commitPublication from "./commit-publication.mjs";

export default async function cleanupConductorRun({
  conductorStatus,
  statusDirectory,
  rm,
  repositoryCommitScript,
  dryRun,
  skipPublication,
  completedNoOp,
  completedSuccessfully,
  run,
  log,
  notifyFailure,
  lockDir,
}) {
  if (conductorStatus) conductorStatus.stop();
  if (statusDirectory) await rm(statusDirectory, { recursive: true, force: true });
  await commitPublication({
    repositoryCommitScript,
    dryRun,
    skipPublication,
    completedNoOp,
    completedSuccessfully,
    run,
    log,
    notifyFailure,
  });
  await rm(lockDir, { recursive: true, force: true });
}
