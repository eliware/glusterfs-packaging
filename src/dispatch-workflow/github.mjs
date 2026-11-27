export default function createWorkflowGithubClient({
  dispatchedAt,
  dispatchId,
  ghAttempts,
  ghBackoffMs,
  ghPath,
  listArgs,
  repoRoot,
  run,
  sleep,
  workflow,
}) {
  const errorText = (error) =>
    [error?.message, error?.stderr, error?.stdout]
      .filter(Boolean)
      .map((value) => String(value).trim())
      .filter(Boolean)
      .join("\n");
  const permanentError = (error) =>
    /HTTP (?:400|401|404|422)\b|Unexpected inputs provided|workflow .* not found|not found/i.test(
      errorText(error),
    );
  const runGh = async (args, label) => {
    let lastError;
    for (let attempt = 1; attempt <= ghAttempts; attempt += 1) {
      try {
        return await run(ghPath, args, { capture: true, cwd: repoRoot });
      } catch (error) {
        lastError = error;
        if (permanentError(error)) {
          const failure = new Error(`GitHub rejected ${label}: ${errorText(error)}`);
          failure.code = "GITHUB_PERMANENT_ERROR";
          failure.cause = error;
          throw failure;
        }
        if (attempt === ghAttempts) break;
        const delay = Math.min(
          30000,
          ghBackoffMs * 2 ** (attempt - 1) + Math.round(Math.random() * 500),
        );
        console.error(
          `[conductor] GitHub retry ${label} attempt=${attempt}/${ghAttempts} wait=${Math.ceil(delay / 1000)}s`,
        );
        await sleep(delay);
      }
    }
    const failure = new Error(
      `GitHub ${label} failed after ${ghAttempts} attempts: ${errorText(lastError)}`,
    );
    failure.code = "GITHUB_RETRY_EXHAUSTED";
    failure.cause = lastError;
    throw failure;
  };
  const findRun = async () => {
    const runs = JSON.parse((await runGh(listArgs, `${workflow} run list`)).stdout);
    return runs
      .filter(
        (item) =>
          Date.parse(item.createdAt) >= dispatchedAt - 30000 && item.event === "workflow_dispatch",
      )
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
      .find((item) => `${item.displayTitle || ""} ${item.name || ""}`.includes(dispatchId));
  };
  return { findRun, runGh };
}
