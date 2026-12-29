import createKubernetesLeasePolicy from "../lease/policy.mjs";

const leaseEndpoint = (namespace, name) =>
  `/apis/coordination.k8s.io/v1/namespaces/${encodeURIComponent(namespace)}/leases/${encodeURIComponent(name)}`;
const { leaseSpec, timestamp, assertTakeoverAllowed } = createKubernetesLeasePolicy();
const exclusionAnnotation = "eliware.io/build-worker-exclusion";
const maximumSharedLeaseUpdates = 3;

export default async function acquireLeaseResource({
  request,
  namespace,
  name,
  identity,
  durationSeconds,
  now,
  sharedWorkerLease = false,
}) {
  const currentTime = () => request.serverNow?.() ?? now();
  const endpoint = leaseEndpoint(namespace, name);
  const collection = endpoint.slice(0, endpoint.lastIndexOf("/"));
  if (sharedWorkerLease) {
    for (let attempt = 1; attempt <= maximumSharedLeaseUpdates; attempt += 1) {
      let lease;
      try {
        lease = await request(endpoint);
      } catch (error) {
        if (error.status === 404)
          throw new Error(`Shared BuildKit worker Lease ${name} is missing`, { cause: error });
        throw error;
      }
      const exclusion = lease.metadata?.annotations?.[exclusionAnnotation];
      if (exclusion)
        throw new Error(
          `Kubernetes Lease ${name} excludes a worker after uncertain termination: ${exclusion}`,
        );
      if (lease.spec?.holderIdentity) {
        assertTakeoverAllowed({
          lease,
          identity,
          name,
          serverNow: request.serverNow,
          now: currentTime,
        });
      }
      try {
        await request(endpoint, {
          method: "PUT",
          body: {
            ...lease,
            metadata: { ...lease.metadata, resourceVersion: lease.metadata.resourceVersion },
            spec: leaseSpec(identity, durationSeconds, timestamp(currentTime()), {
              ...lease.spec,
              leaseTransitions:
                Number(lease.spec?.leaseTransitions || 0) +
                (lease.spec?.holderIdentity === identity ? 0 : 1),
            }),
          },
        });
        return {
          endpoint,
          currentTime,
          timestamp: () => timestamp(currentTime()),
          createSpec: (time, previous) => leaseSpec(identity, durationSeconds, time, previous),
        };
      } catch (error) {
        if (error.status !== 409 || attempt === maximumSharedLeaseUpdates) throw error;
      }
    }
  }
  try {
    await request(collection, {
      method: "POST",
      body: {
        apiVersion: "coordination.k8s.io/v1",
        kind: "Lease",
        metadata: { name, namespace },
        spec: leaseSpec(identity, durationSeconds, timestamp(currentTime())),
      },
    });
  } catch (error) {
    if (error.status !== 409) throw error;
    const lease = await request(endpoint);
    const exclusion = lease.metadata?.annotations?.[exclusionAnnotation];
    if (exclusion)
      throw new Error(
        `Kubernetes Lease ${name} excludes a worker after uncertain termination: ${exclusion}`,
      );
    assertTakeoverAllowed({
      lease,
      identity,
      name,
      serverNow: request.serverNow,
      now: currentTime,
    });
    await request(endpoint, {
      method: "PATCH",
      body: {
        metadata: { resourceVersion: lease.metadata.resourceVersion },
        spec: leaseSpec(identity, durationSeconds, timestamp(currentTime()), {
          ...lease.spec,
          leaseTransitions: Number(lease.spec?.leaseTransitions || 0) + 1,
        }),
      },
    });
  }
  return {
    endpoint,
    currentTime,
    timestamp: () => timestamp(currentTime()),
    createSpec: (time, previous) => leaseSpec(identity, durationSeconds, time, previous),
  };
}
