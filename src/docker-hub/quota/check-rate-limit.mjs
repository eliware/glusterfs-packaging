import { default as dockerHubBasicAuthorization } from "../auth/basic-authorization.mjs";
import { default as readDockerHubCredentials } from "../auth/read-credentials.mjs";
import isDockerHubReference from "./reference.mjs";
import { DockerHubUnavailableError } from "./errors.mjs";
import parseDockerHubQuotaHeaders from "./headers.mjs";
const DOCKER_AUTH_URL =
  "https://auth.docker.io/token?service=registry.docker.io&scope=repository:ratelimitpreview/test:pull";
const DOCKER_MANIFEST_URL =
  "https://registry-1.docker.io/v2/ratelimitpreview/test/manifests/latest";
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
  return parseDockerHubQuotaHeaders(response, minimumRemaining);
}
