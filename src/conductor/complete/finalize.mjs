export default async function finalizeCompletion({
  dryRun,
  log,
  failed,
  partial,
  finalizePublication,
}) {
  let finalizationFailed = false;
  if (!dryRun && !failed && !partial) {
    try {
      if (typeof finalizePublication !== "function")
        throw new Error("final repository signing and verification are not configured");
      await finalizePublication();
    } catch (error) {
      log("final repository signing or verification failed", error.message);
      finalizationFailed = true;
    }
  }
  return {
    finalizationFailed,
    failed: finalizationFailed,
  };
}
