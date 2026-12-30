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

export default function quotaValues(response) {
  const limitHeader = header(response, "ratelimit-limit");
  const limit = quotaNumber(limitHeader);
  const remaining = quotaNumber(header(response, "ratelimit-remaining"));
  const retryAfter = quotaNumber(header(response, "retry-after"));
  return { limit, remaining, retryAfter, windowSeconds: windowSeconds(limitHeader) };
}
