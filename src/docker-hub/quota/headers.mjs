import { DockerHubRateLimitError, DockerHubUnavailableError } from "./errors.mjs";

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

export default function parseDockerHubQuotaHeaders(response, minimumRemaining) {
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
