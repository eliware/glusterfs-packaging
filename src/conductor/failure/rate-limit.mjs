export default async function handleRateLimit({
  error,
  GitHubRateLimitError,
  log,
  notifyConductor,
}) {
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
