export default function createRunWait({
  request,
  sleep = (duration) => new Promise((resolve) => setTimeout(resolve, duration)),
  repository,
  api,
}) {
  const runTitles = {
    "rpm-package-build.yml": "Build RPM package candidate",
    "deb-package-build.yml": "Build DEB package candidate",
  };
  async function cancelRun(runId) {
    await request(`${api}/repos/${repository}/actions/runs/${encodeURIComponent(runId)}/cancel`, {
      method: "POST",
    });
  }

  return async function waitForRun({
    workflow,
    requestId,
    workflowRevision,
    timeoutMs = 30 * 60_000,
    signal,
  }) {
    const runTitle = runTitles[workflow];
    if (!runTitle) throw new Error(`unsupported package workflow: ${workflow}`);
    const started = Date.now();
    const url = `${api}/repos/${repository}/actions/workflows/${encodeURIComponent(workflow)}/runs?event=workflow_dispatch&per_page=100`;
    let activeRun;
    const cancelActiveRun = () => {
      if (activeRun && activeRun.status !== "completed")
        void cancelRun(activeRun.id).catch(() => {});
    };
    signal?.addEventListener("abort", cancelActiveRun, { once: true });
    try {
      while (Date.now() - started < timeoutMs) {
        if (signal?.aborted) throw signal.reason || new Error("GitHub Actions wait was cancelled");
        let page = 1;
        let run;
        while (!run) {
          if (signal?.aborted)
            throw signal.reason || new Error("GitHub Actions wait was cancelled");
          if (Date.now() - started >= timeoutMs) {
            cancelActiveRun();
            throw new Error("GitHub Actions workflow timed out");
          }
          const response = await request(`${url}&page=${page}`, { signal });
          const payload = await response.json();
          const runs = payload.workflow_runs || [];
          run = runs.find((candidate) => candidate.display_title === `${runTitle} ${requestId}`);
          if (run || runs.length < 100) break;
          page += 1;
        }
        if (run) {
          activeRun = run;
          if (run.head_sha !== workflowRevision)
            throw new Error("GitHub Actions run used an unexpected workflow revision");
          if (run.status === "completed") {
            if (run.conclusion !== "success")
              throw new Error(
                `GitHub Actions run completed with ${run.conclusion || "no conclusion"}`,
              );
            return run;
          }
        }
        await sleep(2_000);
      }
      cancelActiveRun();
      throw new Error("GitHub Actions workflow timed out");
    } finally {
      signal?.removeEventListener("abort", cancelActiveRun);
    }
  };
}
