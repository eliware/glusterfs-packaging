export default async function monitorWorkflow({
  candidateId,
  estimateBuildProgress,
  formatEta,
  getRunStatus,
  logDirectory,
  monitorTimeoutMs,
  readLogLines,
  runId,
  sleep,
  writeStatus,
  workflow,
  pollIntervalMs,
}) {
  let progressStartedAt;
  let finalStatus;
  const deadline = Date.now() + monitorTimeoutMs;
  while (!finalStatus || finalStatus.status !== "completed") {
    if (Date.now() >= deadline)
      throw new Error(
        `${workflow} run ${runId} exceeded monitoring deadline of ${Math.ceil(monitorTimeoutMs / 60000)} minutes`,
      );
    let status;
    try {
      status = await getRunStatus(runId);
      if (!status) throw new Error(`run ${runId} is absent from GitHub status list`);
    } catch (error) {
      await writeStatus({ state: "status_query_failed", error: error.message });
      console.error(`[conductor] ${workflow} run=${runId} status query failed: ${error.message}`);
      await sleep(Math.max(pollIntervalMs, 10000));
      continue;
    }
    const lines = await readLogLines({ candidateId, logDirectory, runId });
    const state = status.status === "completed" ? status.conclusion : status.status;
    if (lines > 0 && !progressStartedAt) progressStartedAt = Date.now();
    const progress = estimateBuildProgress(lines, progressStartedAt, Date.now());
    await writeStatus({
      run_id: runId,
      state: state || "unknown",
      percent: progress.percent,
      eta: formatEta(progress.etaSeconds),
      log: `${progress.lines}/${progress.target}`,
    });
    finalStatus = status;
    if (status.status !== "completed") await sleep(pollIntervalMs);
  }
  if (finalStatus?.conclusion !== "success")
    throw new Error(
      `${workflow} run ${runId} finished with ${finalStatus?.conclusion || "unknown conclusion"}`,
    );
  await writeStatus({ run_id: runId, state: "success", conclusion: finalStatus.conclusion });
  return finalStatus;
}
