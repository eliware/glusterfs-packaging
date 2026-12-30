import workerIdentity from "./identity.mjs";
import readWorkerTls from "./tls.mjs";
export default async function loadBuildWorkers({ environment, readFile }) {
  const file = environment.CONDUCTOR_BUILD_WORKERS_CONFIG_FILE;
  if (!file) throw new Error("CONDUCTOR_BUILD_WORKERS_CONFIG_FILE is required");
  let workers;
  try {
    workers = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    throw new Error("CONDUCTOR_BUILD_WORKERS_CONFIG_FILE must contain valid JSON", {
      cause: error,
    });
  }
  if (!Array.isArray(workers) || workers.length === 0)
    throw new Error("build worker configuration must contain at least one worker");
  const ids = new Set();
  const endpoints = new Map();
  const leases = new Map();
  return Promise.all(
    workers.map(async (worker, index) => {
      const identity = workerIdentity(worker, index, { ids, endpoints, leases });
      const { id } = identity;
      const leaseDurationSeconds = Number(worker.leaseDurationSeconds);
      const renewEveryMs = Number(worker.renewEveryMs);
      const maxAttempts = Number(worker.maxAttempts);
      const retryDelayMs = Number(worker.retryDelayMs);
      if (!Number.isInteger(leaseDurationSeconds) || leaseDurationSeconds < 3)
        throw new Error(`build worker ${id} has an invalid Lease duration`);
      if (
        !Number.isInteger(renewEveryMs) ||
        renewEveryMs < 1 ||
        renewEveryMs >= leaseDurationSeconds * 1000
      )
        throw new Error(`build worker ${id} has an invalid renewal interval`);
      if (!Number.isInteger(maxAttempts) || maxAttempts < 1)
        throw new Error(`build worker ${id} has an invalid attempt limit`);
      if (!Number.isInteger(retryDelayMs) || retryDelayMs < 1 || retryDelayMs > 60_000)
        throw new Error(`build worker ${id} has an invalid retry delay`);
      const tls = await readWorkerTls(worker, index, id, readFile);
      return { ...identity, leaseDurationSeconds, renewEveryMs, maxAttempts, retryDelayMs, ...tls };
    }),
  );
}
