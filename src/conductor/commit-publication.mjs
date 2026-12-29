export default async function commitPublication({
  repositoryCommitScript,
  dryRun,
  skipPublication,
  completedNoOp,
  completedSuccessfully,
  announce,
  run,
  log,
  notifyFailure,
}) {
  if (
    !repositoryCommitScript ||
    dryRun ||
    skipPublication ||
    (!completedNoOp && !completedSuccessfully)
  )
    return true;
  try {
    log("committing and pushing repository state");
    await run("node", [repositoryCommitScript], { stream: true, silent: true });
    log("repository state committed and pushed");
  } catch (error) {
    log("repository commit/push failed", error.message);
    await notifyFailure("Repository commit/push failed", error);
    process.exitCode = 1;
    return false;
  }
  await announce?.();
  return true;
}
