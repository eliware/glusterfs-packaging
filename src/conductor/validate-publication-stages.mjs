export default async function validatePublicationStages({
  dryRun,
  skipPublication,
  validateFinalPublication,
  log,
  notifyFailure,
  runId,
  signal,
}) {
  if (dryRun || skipPublication) return false;
  const check = () => {
    if (signal?.aborted) throw signal.reason || new Error("Conductor run was cancelled");
  };
  check();
  try {
    await validateFinalPublication();
  } catch (error) {
    check();
    log("final publication validation failed", error.message);
    await notifyFailure("Final publication validation failed", error, [
      { name: "Run", value: runId },
    ]);
    process.exitCode = 1;
    return true;
  }
  check();
  return false;
}
