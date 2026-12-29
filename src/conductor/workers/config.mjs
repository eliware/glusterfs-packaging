import path from "node:path";

const required = (worker, name, index) => {
  const value = worker[name];
  if (typeof value !== "string" || !value.trim())
    throw new Error(`worker ${index + 1} requires ${name}`);
  return value.trim();
};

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
      if (!worker || typeof worker !== "object" || Array.isArray(worker))
        throw new Error(`worker ${index + 1} must be an object`);
      const id = required(worker, "id", index);
      const endpoint = required(worker, "endpoint", index);
      const namespace = required(worker, "namespace", index);
      const leaseName = required(worker, "leaseName", index);
      const serverName = required(worker, "serverName", index);
      const builderDigest = required(worker, "builderDigest", index);
      if (!/^sha256:[a-f0-9]{64}$/.test(builderDigest))
        throw new Error(`build worker ${id} has an invalid builder digest`);
      if (!/^[a-z0-9](?:[-a-z0-9]*[a-z0-9])?$/.test(id))
        throw new Error(`worker ${index + 1} has an invalid id`);
      if (ids.has(id)) throw new Error(`build worker id is duplicated: ${id}`);
      ids.add(id);
      let address;
      try {
        address = new URL(endpoint);
      } catch {
        throw new Error(`build worker ${id} endpoint must be a TCP URL`);
      }
      if (address.protocol !== "tcp:" || !address.hostname || !address.port)
        throw new Error(`build worker ${id} endpoint must be a TCP URL`);
      const hostname = address.hostname.toLowerCase().replace(/\.$/, "");
      if (
        address.username ||
        address.password ||
        address.search ||
        address.hash ||
        (address.pathname && address.pathname !== "/") ||
        address.hostname.includes("%") ||
        address.hostname.startsWith("[") ||
        hostname.split(".").some((part) => !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(part))
      )
        throw new Error(`build worker ${id} endpoint has ambiguous components`);
      const normalizedEndpoint = `tcp://${hostname}:${address.port}`;
      if (!/^[a-z0-9](?:[-a-z0-9.]*[a-z0-9])?$/.test(namespace))
        throw new Error(`build worker ${id} has an invalid Lease namespace`);
      if (!/^[a-z0-9](?:[-a-z0-9.]*[a-z0-9])?$/.test(leaseName))
        throw new Error(`build worker ${id} has an invalid Lease name`);
      const leaseKey = `${namespace}/${leaseName}`;
      if (endpoints.has(normalizedEndpoint))
        throw new Error(
          `build worker ${id} shares an endpoint with ${endpoints.get(normalizedEndpoint)}`,
        );
      if (leases.has(leaseKey))
        throw new Error(`build worker ${id} shares Lease ${leaseKey} with ${leases.get(leaseKey)}`);
      endpoints.set(normalizedEndpoint, id);
      leases.set(leaseKey, id);
      if (!/^[a-z0-9](?:[-a-z0-9.]*[a-z0-9])?$/.test(serverName))
        throw new Error(`build worker ${id} has an invalid TLS server name`);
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
      const tls = {};
      for (const name of ["caFile", "certFile", "keyFile"]) {
        const value = required(worker, name, index);
        if (!path.isAbsolute(value) || value.includes(",") || /[\r\n]/.test(value))
          throw new Error(`build worker ${id} ${name} must be an absolute file path`);
        try {
          await readFile(value);
        } catch (error) {
          throw new Error(`build worker ${id} ${name} must be readable`, { cause: error });
        }
        tls[name] = value;
      }
      return {
        id,
        endpoint: normalizedEndpoint,
        namespace,
        leaseName,
        serverName,
        builderDigest,
        leaseDurationSeconds,
        renewEveryMs,
        maxAttempts,
        retryDelayMs,
        ...tls,
      };
    }),
  );
}
