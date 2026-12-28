import handleNoOpRun from "./failure/no-op.mjs";
import handleRateLimit from "./failure/rate-limit.mjs";
import handleDockerHubOutage from "./failure/outage.mjs";

export default async function handleRunFailure({
  error,
  NoOpRun,
  DockerHubRateLimitError,
  GitHubRateLimitError,
  DockerHubUnavailableError,
  log,
  notifyFailure,
  notifyConductor,
}) {
  if (error instanceof NoOpRun) return handleNoOpRun({ error, log, notifyConductor });
  if (error instanceof DockerHubRateLimitError || error instanceof GitHubRateLimitError)
    return handleRateLimit({ error, GitHubRateLimitError, log, notifyConductor });
  if (error instanceof DockerHubUnavailableError) {
    log("Docker Hub preflight failed", error.message);
    return handleDockerHubOutage({ error, notifyFailure });
  }
  await notifyFailure("Conductor failed", error).catch((notifyError) =>
    log("fatal failure notification failed", notifyError.message),
  );
  return { completedNoOp: false, unhandled: error };
}
