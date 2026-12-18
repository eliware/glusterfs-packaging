import { default as dockerHubBasicAuthorization } from "../auth/basic-authorization.mjs";
import { default as readDockerHubCredentials } from "../auth/read-credentials.mjs";
import isDockerHubReference from "./reference.mjs";
import { DockerHubRateLimitError, DockerHubUnavailableError } from "./errors.mjs";
const DOCKER_AUTH_URL =
  "https://auth.docker.io/token?service=registry.docker.io&scope=repository:ratelimitpreview/test:pull";
const DOCKER_MANIFEST_URL =
  "https://registry-1.docker.io/v2/ratelimitpreview/test/manifests/latest";
const header = (response, name) =>
  response.headers?.get?.(name) || response.headers?.get?.(name.toLowerCase()) || "";
const windowSeconds = (value) => {
  const match = /;w=(\d+)/i.exec(value);
  return match ? Number(match[1]) : 3600;
};
const quotaNumber = (value) => {
  const match = /^\s*(\d+)/.exec(String(value || ""));
  return match ? Number(match[1]) : null;
};
export default async function checkDockerHubRateLimit(
  references,
  fetchImpl = globalThis.fetch,
  {
    credentials = null,
    minimumRemaining = 24,
    readCredentials = readDockerHubCredentials,
    basicAuthorization = dockerHubBasicAuthorization,
    isReference = isDockerHubReference,
  } = {},
) {
  if (
    !references.some(
      (reference) => isReference(reference) && !/@sha256:[0-9a-f]{64}$/i.test(String(reference)),
    )
  )
    return { checked: false };
  credentials ||= await readCredentials();
  if (!credentials)
    throw new Error(
      "Docker Hub authentication is required; run docker login or set DOCKERHUB_USERNAME and DOCKERHUB_TOKEN",
    );
  let tokenResponse;
  try {
    tokenResponse = await fetchImpl(DOCKER_AUTH_URL, {
      headers: { Authorization: basicAuthorization(credentials) },
    });
  } catch (error) {
    throw new DockerHubUnavailableError(`Docker Hub token request failed: ${error.message}`);
  }
  if (!tokenResponse.ok)
    throw new DockerHubUnavailableError(
      `Docker Hub quota token request returned HTTP ${tokenResponse.status}`,
      tokenResponse.status >= 500 ? 30 : 3600,
    );
  const token = (await tokenResponse.json()).token;
  let response;
  try {
    response = await fetchImpl(DOCKER_MANIFEST_URL, {
      method: "HEAD",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (error) {
    throw new DockerHubUnavailableError(`Docker Hub quota request failed: ${error.message}`);
  }
  if (response.status === 429)
    throw new DockerHubRateLimitError(
      "Docker Hub rate limit exhausted",
      quotaNumber(header(response, "retry-after")) || 3600,
    );
  if (!response.ok)
    throw new DockerHubUnavailableError(
      `Docker Hub quota request returned HTTP ${response.status}`,
      response.status >= 500 ? 30 : 3600,
    );
  const limitHeader = header(response, "ratelimit-limit");
  const limit = quotaNumber(limitHeader);
  const remaining = quotaNumber(header(response, "ratelimit-remaining"));
  const retryAfter = quotaNumber(header(response, "retry-after"));
  if (limit === null || remaining === null)
    throw new DockerHubUnavailableError("Docker Hub quota response omitted rate-limit headers");
  if (remaining <= 0 || remaining < minimumRemaining)
    throw new DockerHubRateLimitError(
      `Docker Hub quota too low (${limit}; ${remaining} remaining; minimum ${minimumRemaining})`,
      Number.isInteger(retryAfter) ? retryAfter : windowSeconds(limitHeader),
    );
  return { checked: true, limit, remaining, windowSeconds: windowSeconds(limitHeader) };
}
