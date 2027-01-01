import handleNoOpRun from "./failure/no-op.mjs";
import handleRateLimit from "./failure/rate-limit.mjs";

export default async function handleRunFailure({
  error,
  NoOpRun,
  GitHubRateLimitError,
  log,
  notifyFailure,
  notifyConductor,
}) {
  if (error instanceof NoOpRun) return handleNoOpRun({ error, log, notifyConductor });
  if (error instanceof GitHubRateLimitError)
    return handleRateLimit({ error, GitHubRateLimitError, log, notifyConductor });
  await notifyFailure("Conductor failed", error).catch((notifyError) =>
    log("fatal failure notification failed", notifyError.message),
  );
  return { completedNoOp: false, unhandled: error };
}
