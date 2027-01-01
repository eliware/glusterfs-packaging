import resolveUpstreamInputs from "./upstream.mjs";
export default async function upstreamInputs({
  env,
  dryRun,
  log,
  retryUpstream,
  run,
  checkGitHubRateLimit,
}) {
  const selected = env("CONDUCTOR_LANES", "epel10-stable,epel10-rolling")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (!selected.some((id) => ["epel10-stable", "epel10-rolling"].includes(id)))
    throw new Error("no conductor lanes selected");
  const { stableTag, sourceCommit, rollingCommit, failures } = await resolveUpstreamInputs({
    selected,
    retryUpstream,
    run,
    checkGitHubRateLimit,
    log,
  });
  const preflight = dryRun && env("CONDUCTOR_SERVICE_CHILD", "") === "1";
  if (preflight) for (const id of failures.keys()) log("source unavailable during preflight", id);
  return { stableTag, sourceCommit, rollingCommit, failures, preflight };
}
