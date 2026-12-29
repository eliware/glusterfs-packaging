import cleanupPublication from "./cleanup/publication.mjs";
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
  announce,
  run,
  log,
  notifyFailure,
  lockDir,
}) {
  let publicationCommitted = true;
  try {
    try {
      await cleanupConductorStatus({ conductorStatus, statusDirectory, rm });
    } finally {
      publicationCommitted = await cleanupPublication({
        repositoryCommitScript,
        dryRun,
        skipPublication,
        completedNoOp,
        completedSuccessfully,
        announce,
        run,
        log,
        notifyFailure,
      });
    }
  } finally {
    if (publicationCommitted && lockDir) await rm(lockDir, { recursive: true, force: true });
  }
}
