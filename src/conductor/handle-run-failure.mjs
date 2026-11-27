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
  if (error instanceof NoOpRun) {
    log("NOOP", "all package and image checkpoints are current; repository left unchanged");
    await notifyConductor({
      title: "Conductor no-op completed",
      description: "No upstream or build inputs changed; no artifacts were rebuilt.",
      status: "success",
      fields: [{ name: "Run", value: error.runId }],
    });
    log("run result", `run=${error.runId} no-op=true`);
    process.exitCode = 0;
    return { completedNoOp: true };
  }
  if (error instanceof DockerHubRateLimitError || error instanceof GitHubRateLimitError) {
    const waitMinutes = Math.ceil(error.retryAfterSeconds / 60);
    const service = error instanceof GitHubRateLimitError ? "GitHub API" : "Docker Hub";
    log("run deferred", `${error.message}; retry in about ${waitMinutes}m`);
    await notifyConductor({
      title: "Conductor run deferred",
      description: `No builds were started because ${service} rate limits prevented trustworthy preflight verification.`,
      status: "info",
      fields: [
        { name: "Reason", value: error.message },
        { name: "Retry", value: `in about ${waitMinutes} minutes` },
      ],
    });
    process.exitCode = 0;
    return { completedNoOp: false };
  }
  if (error instanceof DockerHubUnavailableError) {
    log("Docker Hub preflight failed", error.message);
    await notifyFailure("Docker Hub preflight failed", error);
    process.exitCode = 1;
    return { completedNoOp: false };
  }
  await notifyFailure("Conductor failed", error).catch((notifyError) =>
    log("fatal failure notification failed", notifyError.message),
  );
  return { completedNoOp: false, unhandled: error };
}
