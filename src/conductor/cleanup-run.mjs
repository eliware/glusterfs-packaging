import commitPublication from "./commit-publication.mjs";
import cleanupConductorStatus from "./cleanup/status.mjs";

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
  try {
    await cleanupConductorStatus({ conductorStatus, statusDirectory, rm });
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
  } finally {
    await rm(lockDir, { recursive: true, force: true });
  }
}
