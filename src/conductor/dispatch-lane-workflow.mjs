import path from "node:path";

export default async function dispatchLaneWorkflow({
  workflow,
  artifact,
  fields,
  dryRun,
  repoRoot,
  run,
  statusDirectory,
  runId,
  log,
  notifyFailure,
}) {
  if (dryRun) return { dry_run: true, workflow, fields };
  const label =
    fields.candidate_id ||
    [fields.channel, fields.version, fields.distribution].filter(Boolean).join("/") ||
    workflow;
  const source = fields.source_commit ? `source=${String(fields.source_commit).slice(0, 12)}` : "";
  log(`${label}: dispatch started`, `${workflow} ${source}`.trim());
  const args = [
    path.join(repoRoot, "bin/dispatch-workflow.mjs"),
    "--workflow",
    workflow,
    "--artifact",
    artifact,
  ];
  for (const [name, value] of Object.entries(fields)) args.push(`--${name}`, value);
  let result;
  try {
    result = await run("node", args, {
      capture: true,
      stream: true,
      silent: true,
      env: { ...process.env, CONDUCTOR_STATUS_DIR: statusDirectory, CONDUCTOR_RUN_ID: runId },
    });
  } catch (error) {
    log(`${label}: dispatch failed`, `${workflow} ${error.message}`);
    await notifyFailure(`${label} dispatch failed`, error, [{ name: "Workflow", value: workflow }]);
    throw error;
  }
  const lines = result.stdout.trim().split(/\r?\n/).filter(Boolean);
  const output = JSON.parse(lines.at(-1));
  log(
    `${label}: dispatch completed`,
    `${workflow} run=${output.run_id || "unknown"} artifact=${artifact}`,
  );
  return output;
}
