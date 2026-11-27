#!/usr/bin/env node
import { mkdir, readFile, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { env, repoRoot, run, tempDir } from "./lib.mjs";
import estimateBuildProgress from "./progress-estimate/estimate.mjs";
import formatEta from "./progress-estimate/format-eta.mjs";
import createWorkflowGithubClient from "./dispatch-workflow/github.mjs";
import createWorkflowStatusCache from "./dispatch-workflow/status/cache.mjs";
import createWorkflowStatusWriter from "./dispatch-workflow/status/writer.mjs";
import readWorkflowLogLines from "./dispatch-workflow/local-log-lines.mjs";
import downloadWorkflowResult from "./dispatch-workflow/download-result.mjs";
import parseWorkflowArguments from "./dispatch-workflow/parse-arguments.mjs";
import monitorWorkflow from "./dispatch-workflow/monitor.mjs";
const BUILD_POLL_INTERVAL_MS = 10000;

export default async function dispatchWorkflow({
  sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
} = {}) {
  const { args, required } = parseWorkflowArguments(process.argv);
  const workflow = required("workflow");
  const artifact = required("artifact");
  const ref = env("WORKFLOW_REF", "main");
  const ghPath = env("GH_PATH", "gh");
  const dispatchedAt = Date.now();
  const ghAttempts = Number(env("CONDUCTOR_GH_ATTEMPTS", "5"));
  const ghBackoffMs = Number(env("CONDUCTOR_GH_BACKOFF_MS", "2000"));
  const statusCachePath = env(
    "CONDUCTOR_GH_STATUS_CACHE",
    "/mnt/pvc/gluster-build-workspaces/conductor/github-status.json",
  );
  const statusCacheTtlMs = Number(env("CONDUCTOR_GH_STATUS_CACHE_TTL_MS", "10000"));
  const statusCacheLock = `${statusCachePath}.lock`;
  const monitorTimeoutMs = Number(env("CONDUCTOR_WORKFLOW_TIMEOUT_MS", String(2 * 60 * 60 * 1000)));
  const fields = {};
  for (const [name, value] of args) {
    if (!["workflow", "artifact"].includes(name)) fields[name] = value;
  }
  const dispatchId = randomUUID();
  const statusDirectory = env("CONDUCTOR_STATUS_DIR", "");
  const statusPath = statusDirectory ? path.join(statusDirectory, `${dispatchId}.json`) : "";
  const statusLabel = args.get("candidate_id") || workflow;
  fields.dispatch_id = dispatchId;
  const dispatchArgs = [
    "workflow",
    "run",
    workflow,
    "--ref",
    ref,
    ...Object.entries(fields).flatMap(([name, value]) => ["-f", `${name}=${value}`]),
  ];
  const listArgs = [
    "run",
    "list",
    "--workflow",
    workflow,
    "--event",
    "workflow_dispatch",
    "--limit",
    "50",
    "--json",
    "databaseId,createdAt,displayTitle,name,event,workflowName",
  ];
  const { findRun, runGh } = createWorkflowGithubClient({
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
  });
  const { getRunStatus } = createWorkflowStatusCache({
    env,
    runGh,
    sleep,
    statusCacheLock,
    statusCachePath,
    statusCacheTtlMs,
  });
  const writeStatus = createWorkflowStatusWriter({
    dispatchId,
    statusLabel,
    statusPath,
    statusDirectory,
    workflow,
  });
  let dispatchAccepted = false;
  for (let attempt = 1; attempt <= 3 && !dispatchAccepted; attempt += 1) {
    try {
      await runGh(dispatchArgs, `${workflow} dispatch`);
      dispatchAccepted = true;
    } catch (error) {
      // A network error can occur after GitHub accepts the run. Check its ID
      // before retrying so a brief outage cannot start duplicate work.
      if (error.code === "GITHUB_PERMANENT_ERROR") throw error;
      if (await findRun()) dispatchAccepted = true;
      else if (attempt === 3) throw error;
    }
  }

  let runId;
  for (let attempt = 0; attempt < 90 && !runId; attempt += 1) {
    const matching = await findRun();
    if (matching) runId = matching.databaseId;
    if (!runId) await sleep(2000);
  }
  if (!runId) throw new Error(`could not find dispatched ${workflow} run`);

  const workspaceDir = args.get("workspace_dir");
  const candidateId = args.get("candidate_id");
  const logDirectory = workspaceDir && path.join(workspaceDir, "logs");
  await monitorWorkflow({
    candidateId,
    estimateBuildProgress,
    formatEta,
    getRunStatus,
    logDirectory,
    monitorTimeoutMs,
    pollIntervalMs: BUILD_POLL_INTERVAL_MS,
    readLogLines: readWorkflowLogLines,
    runId,
    sleep,
    writeStatus,
    workflow,
  });

  await downloadWorkflowResult({
    artifact,
    mkdir,
    readFile,
    rm,
    run,
    runGh,
    runId,
    tempDir,
    workflow,
  });
}
