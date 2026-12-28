import { DockerHubUnavailableError } from "./errors.mjs";

export default async function retryDockerHubPreflight({ attempts, backoffMs, log, sleep, check }) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await check();
    } catch (error) {
      if (!(error instanceof DockerHubUnavailableError) || attempt === attempts) throw error;
      const delay = Math.min(30_000, attempt * backoffMs);
      log(
        "Docker Hub preflight retry",
        `attempt=${attempt + 1}/${attempts} wait=${Math.ceil(delay / 1000)}s`,
      );
      await sleep(delay);
    }
  }
  throw new Error("Docker Hub preflight retry loop ended unexpectedly");
}
