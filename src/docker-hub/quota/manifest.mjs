import { DockerHubUnavailableError } from "./errors.mjs";

const DOCKER_MANIFEST_URL =
  "https://registry-1.docker.io/v2/ratelimitpreview/test/manifests/latest";

export default async function requestDockerHubQuotaManifest(fetchImpl, token) {
  try {
    return await fetchImpl(DOCKER_MANIFEST_URL, {
      method: "HEAD",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (error) {
    throw new DockerHubUnavailableError(`Docker Hub quota request failed: ${error.message}`);
  }
}
