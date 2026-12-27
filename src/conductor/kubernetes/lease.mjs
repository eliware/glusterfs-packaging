import startKubernetesLeaseRenewal from "./renewal.mjs";
import releaseKubernetesLease from "./release.mjs";
import createKubernetesLeasePolicy from "./lease/spec.mjs";

const leaseEndpoint = (namespace, name) =>
  `/apis/coordination.k8s.io/v1/namespaces/${encodeURIComponent(namespace)}/leases/${encodeURIComponent(name)}`;
const { leaseSpec, isExpired, timestamp: kubernetesTimestamp } = createKubernetesLeasePolicy();

export default async function acquireKubernetesLease({
  request,
  namespace,
  name,
  identity,
  durationSeconds = 90,
  renewEveryMs = 30_000,
  now = Date.now,
  setIntervalObject = setInterval,
  clearIntervalObject = clearInterval,
  controller = new AbortController(),
}) {
  if (!namespace || !name || !identity) throw new Error("Kubernetes Lease identity is incomplete");
  if (durationSeconds < 3 || renewEveryMs >= durationSeconds * 1000)
    throw new Error("Kubernetes Lease renewal interval must be shorter than its duration");
  const currentTime = () => request.serverNow?.() ?? now();
  const timestamp = kubernetesTimestamp(currentTime());
  const endpoint = leaseEndpoint(namespace, name);
  const collection = endpoint.slice(0, endpoint.lastIndexOf("/"));
  try {
    await request(collection, {
      method: "POST",
      body: {
        apiVersion: "coordination.k8s.io/v1",
        kind: "Lease",
        metadata: { name, namespace },
        spec: leaseSpec(identity, durationSeconds, timestamp),
      },
    });
  } catch (error) {
    if (error.status !== 409) throw error;
    const lease = await request(endpoint);
    if (lease.spec?.holderIdentity !== identity) {
      if (request.serverNow && !Number.isFinite(request.serverNow()))
        throw new Error(
          `Kubernetes Lease ${name} expiry cannot be checked without API server time`,
        );
      if (!isExpired(lease, currentTime))
        throw new Error(`Kubernetes Lease ${name} is held by another conductor`);
    }
    const takeover = {
      metadata: { resourceVersion: lease.metadata.resourceVersion },
      spec: leaseSpec(identity, durationSeconds, kubernetesTimestamp(currentTime()), {
        ...lease.spec,
        leaseTransitions: Number(lease.spec?.leaseTransitions || 0) + 1,
      }),
    };
    await request(endpoint, { method: "PATCH", body: takeover });
  }
  let stopRenewal;
  try {
    stopRenewal = startKubernetesLeaseRenewal({
      request,
      endpoint,
      identity,
      name,
      renewEveryMs,
      controller,
      setIntervalObject,
      clearIntervalObject,
      createSpec: (time, previous) => leaseSpec(identity, durationSeconds, time, previous),
      timestamp: () => kubernetesTimestamp(currentTime()),
    });
  } catch (error) {
    try {
      await releaseKubernetesLease({
        request,
        endpoint,
        identity,
        controller,
        stopRenewal: () => {},
      });
    } catch (releaseError) {
      throw new AggregateError([error, releaseError], `Kubernetes Lease ${name} cleanup failed`);
    }
    throw error;
  }
  return {
    signal: controller.signal,
    release: () => releaseKubernetesLease({ request, endpoint, identity, controller, stopRenewal }),
  };
}
