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
    const apiOrigin = new URL(api).origin;
    const headers = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...options.headers,
    };
    let target = new URL(url);
    let response;
    for (let redirects = 0; redirects <= 5; redirects += 1) {
      const requestHeaders = target.origin === apiOrigin ? { ...headers } : {};
      response = await fetchObject(target.toString(), {
        ...options,
        headers: requestHeaders,
        redirect: "manual",
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers?.get?.("location");
      if (!location || redirects === 5)
        throw new Error("GitHub Actions request returned an invalid redirect");
      target = new URL(location, target);
      if (target.protocol !== "https:") throw new Error("GitHub Actions redirects must use HTTPS");
      const allowedRedirectHost =
        target.origin === apiOrigin ||
        [
          "github.com",
          "release-assets.githubusercontent.com",
          "objects.githubusercontent.com",
          "pipelines.actions.githubusercontent.com",
        ].includes(target.hostname) ||
        /^productionresultssa\d+\.blob\.core\.windows\.net$/.test(target.hostname);
      if (
        target.origin !== apiOrigin &&
        !["GET", "HEAD"].includes(String(options.method || "GET").toUpperCase())
      )
        throw new Error("GitHub Actions requests with a body cannot redirect outside the API");
      if (!allowedRedirectHost) throw new Error("GitHub Actions redirect uses an untrusted host");
    }
    if (!response.ok) {
      const error = new Error(`GitHub Actions request failed with HTTP ${response.status}`);
      error.status = response.status;
      error.githubRequestId = response.headers?.get?.("x-github-request-id") || "";
      throw error;
    }
    return response;
  }

  async function dispatch({ workflow, ref, inputs, signal }) {
    if (!/^[a-f0-9]{40}$/.test(inputs.workflow_revision || ""))
      throw new Error("workflow_revision must be a full commit SHA");
    if (!inputs.request_id) throw new Error("request_id is required");
    const url = `${api}/repos/${repository}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`;
    try {
      await request(url, {
        method: "POST",
        body: JSON.stringify({ ref, inputs }),
        signal,
      });
    } catch (error) {
      if (error.status === 422 && error.githubRequestId) error.definitivelyRejected = true;
      throw error;
    }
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
