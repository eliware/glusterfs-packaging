const apiRoot = "https://api.github.com";

export default function createActionsClient({
  token,
  repository,
  fetchObject = fetch,
  sleep = (duration) => new Promise((resolve) => setTimeout(resolve, duration)),
  api = apiRoot,
}) {
  if (!token) throw new Error("CONDUCTOR_GITHUB_TOKEN is required");
  if (!/^[^/]+\/[^/]+$/.test(repository || ""))
    throw new Error("CONDUCTOR_GITHUB_REPOSITORY must use owner/name format");

  async function request(url, options) {
    const response = await fetchObject(url, {
      ...options,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...options.headers,
      },
    });
    if (!response.ok) throw new Error(`GitHub Actions request failed with HTTP ${response.status}`);
    return response;
  }

  async function dispatch({ workflow, ref, inputs, signal }) {
    if (!/^[a-f0-9]{40}$/.test(inputs.workflow_revision || ""))
      throw new Error("workflow_revision must be a full commit SHA");
    if (!inputs.request_id) throw new Error("request_id is required");
    const url = `${api}/repos/${repository}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`;
    await request(url, {
      method: "POST",
      body: JSON.stringify({ ref, inputs }),
      signal,
    });
  }

  async function resolveWorkflowRevision(ref, signal) {
    if (!ref) throw new Error("workflow ref is required");
    const response = await request(
      `${api}/repos/${repository}/commits/${encodeURIComponent(ref)}`,
      {
        signal,
      },
    );
    const payload = await response.json();
    if (!/^[a-f0-9]{40}$/.test(payload.sha || ""))
      throw new Error("GitHub returned an invalid workflow revision");
    return payload.sha;
  }

  async function cancelRun(runId) {
    await request(`${api}/repos/${repository}/actions/runs/${encodeURIComponent(runId)}/cancel`, {
      method: "POST",
    });
  }

  async function waitForRun({
    workflow,
    requestId,
    workflowRevision,
    timeoutMs = 30 * 60_000,
    signal,
  }) {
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
        const response = await request(url, { signal });
        const payload = await response.json();
        const run = (payload.workflow_runs || []).find((candidate) =>
          candidate.display_title?.includes(requestId),
        );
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
  }

  async function downloadArtifact({ runId, name, signal }) {
    const url = `${api}/repos/${repository}/actions/runs/${encodeURIComponent(runId)}/artifacts?per_page=100`;
    const response = await request(url, { signal });
    const payload = await response.json();
    const matches = (payload.artifacts || []).filter(
      (artifact) => artifact.name === name && !artifact.expired,
    );
    if (matches.length !== 1) throw new Error("GitHub Actions artifact is missing or ambiguous");
    const artifact = matches[0];
    const expectedArchive = new URL(
      `${api}/repos/${repository}/actions/artifacts/${encodeURIComponent(artifact.id)}/zip`,
    );
    const archiveUrl = new URL(artifact.archive_download_url);
    if (
      archiveUrl.origin !== expectedArchive.origin ||
      archiveUrl.pathname !== expectedArchive.pathname
    )
      throw new Error("GitHub Actions returned an unexpected artifact archive URL");
    const archive = await request(archiveUrl.toString(), {
      headers: { Accept: "application/vnd.github+json" },
      signal,
    });
    return { bytes: Buffer.from(await archive.arrayBuffer()), artifact };
  }

  return { dispatch, resolveWorkflowRevision, waitForRun, downloadArtifact };
}
