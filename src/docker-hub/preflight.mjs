import { default as env } from "../lib/env.mjs";
import { default as checkDockerHubRateLimit } from "./quota/check-rate-limit.mjs";
import retryDockerHubPreflight from "./quota/retry.mjs";
const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
export default async function checkDockerHubPreflight(references, log) {
  const attempts = Number(env("CONDUCTOR_DOCKERHUB_ATTEMPTS", "4"));
  const backoffMs = Number(env("CONDUCTOR_DOCKERHUB_BACKOFF_MS", "5000"));
  const minimumRemaining = Number(env("CONDUCTOR_DOCKERHUB_MIN_REMAINING", "24"));
  return retryDockerHubPreflight({
    attempts,
    backoffMs,
    log,
    sleep,
    check: () => checkDockerHubRateLimit(references, globalThis.fetch, { minimumRemaining }),
  });
}
