import createRunWait from "./run-wait.mjs";
import createArtifactDownloader from "./artifact.mjs";

const apiRoot = "https://api.github.com";

export default function createActionsClient({
  token,
  repository,
  fetchObject = fetch,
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
    if (!response.ok) {
      const error = new Error(`GitHub Actions request failed with HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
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

  return {
    dispatch,
    resolveWorkflowRevision,
    waitForRun: createRunWait({ request, repository, api }),
    downloadArtifact: createArtifactDownloader({ request, repository, api }),
  };
}
