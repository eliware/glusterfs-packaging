import { DockerHubRateLimitError, DockerHubUnavailableError } from "./errors.mjs";

import quotaValues from "./values.mjs";
export default function parseDockerHubQuotaHeaders(response, minimumRemaining) {
  if (response.status === 429)
    throw new DockerHubRateLimitError(
      "Docker Hub rate limit exhausted",
      quotaValues(response).retryAfter || 3600,
    );
  if (!response.ok)
    throw new DockerHubUnavailableError(
      `Docker Hub quota request returned HTTP ${response.status}`,
      response.status >= 500 ? 30 : 3600,
    );
  const { limit, remaining, retryAfter, windowSeconds } = quotaValues(response);
  if (limit === null || remaining === null)
    throw new DockerHubUnavailableError("Docker Hub quota response omitted rate-limit headers");
  if (remaining <= 0 || remaining < minimumRemaining)
    throw new DockerHubRateLimitError(
      `Docker Hub quota too low (${limit}; ${remaining} remaining; minimum ${minimumRemaining})`,
      Number.isInteger(retryAfter) ? retryAfter : windowSeconds,
    );
  return { checked: true, limit, remaining, windowSeconds };
}
