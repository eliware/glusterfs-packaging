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
  if (
    repositoryCommitScript &&
    !dryRun &&
    !skipPublication &&
    !completedNoOp &&
    completedSuccessfully
  ) {
    try {
      log("committing and pushing repository state");
      await run("node", [repositoryCommitScript], { stream: true, silent: true });
      log("repository state committed and pushed");
    } catch (error) {
      log("repository commit/push failed", error.message);
      await notifyFailure("Repository commit/push failed", error);
      process.exitCode = 1;
    }
  }
  await rm(lockDir, { recursive: true, force: true });
}
