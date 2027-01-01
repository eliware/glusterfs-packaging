import createKubernetesLeasePolicy from "../lease/policy.mjs";

const leaseEndpoint = (namespace, name) =>
  `/apis/coordination.k8s.io/v1/namespaces/${encodeURIComponent(namespace)}/leases/${encodeURIComponent(name)}`;
const { leaseSpec, timestamp, assertTakeoverAllowed } = createKubernetesLeasePolicy();
const exclusionAnnotation = "eliware.io/build-worker-exclusion";

export default async function acquireLeaseResource({
  request,
  namespace,
  name,
  identity,
  durationSeconds,
  now,
}) {
  const currentTime = () => request.serverNow?.() ?? now();
  const endpoint = leaseEndpoint(namespace, name);
  const collection = endpoint.slice(0, endpoint.lastIndexOf("/"));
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
    for (let attempt = 1; ; attempt++) {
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
      try {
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
        break;
      } catch (conflict) {
        if (conflict.status !== 409 || attempt === 3) throw conflict;
      }
    }
  }
  return {
    endpoint,
    currentTime,
    timestamp: () => timestamp(currentTime()),
    createSpec: (time, previous) => leaseSpec(identity, durationSeconds, time, previous),
  };
}
