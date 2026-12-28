import { DockerHubUnavailableError } from "./errors.mjs";

const DOCKER_AUTH_URL =
  "https://auth.docker.io/token?service=registry.docker.io&scope=repository:ratelimitpreview/test:pull";

export default async function requestDockerHubQuotaToken(fetchImpl, authorization) {
  let response;
  try {
    response = await fetchImpl(DOCKER_AUTH_URL, { headers: { Authorization: authorization } });
  } catch (error) {
    throw new DockerHubUnavailableError(`Docker Hub token request failed: ${error.message}`);
  }
  if (!response.ok)
    throw new DockerHubUnavailableError(
      `Docker Hub quota token request returned HTTP ${response.status}`,
      response.status >= 500 ? 30 : 3600,
    );
  return (await response.json()).token;
}
