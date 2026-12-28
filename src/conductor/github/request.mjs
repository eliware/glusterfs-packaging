const apiRoot = "https://api.github.com";

export default function createGithubRequest({ token, fetchObject = fetch, api = apiRoot }) {
  async function request(url, options = {}) {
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
  return request;
}
