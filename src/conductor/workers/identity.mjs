import required from "./required.mjs";
export default function workerIdentity(worker, index, { ids, endpoints, leases }) {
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
  return {
    id,
    endpoint: normalizedEndpoint,
    namespace,
    leaseName,
    serverName,
    builderDigest,
  };
}
