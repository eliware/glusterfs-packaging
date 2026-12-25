const leaseEndpoint = (namespace, name) =>
  `/apis/coordination.k8s.io/v1/namespaces/${encodeURIComponent(namespace)}/leases/${encodeURIComponent(name)}`;

function leaseSpec(identity, durationSeconds, timestamp, previous = {}) {
  return {
    holderIdentity: identity,
    leaseDurationSeconds: durationSeconds,
    acquireTime: previous.acquireTime || timestamp,
    renewTime: timestamp,
    leaseTransitions: previous.leaseTransitions || 0,
  };
}

function isExpired(lease, now) {
  const renewed = Date.parse(lease.spec?.renewTime || lease.spec?.acquireTime || "");
  const duration = Number(lease.spec?.leaseDurationSeconds || 0) * 1000;
  return !Number.isFinite(renewed) || now() - renewed >= duration;
}

function kubernetesTimestamp(time) {
  return new Date(time).toISOString().replace(/\.(\d{3})Z$/, ".$1000Z");
}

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
  const timestamp = kubernetesTimestamp(now());
  const endpoint = leaseEndpoint(namespace, name);
  const collection = endpoint.slice(0, endpoint.lastIndexOf("/"));
  let lease;
  try {
    lease = await request(collection, {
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
    lease = await request(endpoint);
    if (lease.spec?.holderIdentity !== identity && !isExpired(lease, now))
      throw new Error(`Kubernetes Lease ${name} is held by another conductor`);
    const takeover = {
      metadata: { resourceVersion: lease.metadata.resourceVersion },
      spec: leaseSpec(identity, durationSeconds, timestamp, {
        ...lease.spec,
        leaseTransitions: Number(lease.spec?.leaseTransitions || 0) + 1,
      }),
    };
    lease = await request(endpoint, { method: "PATCH", body: takeover });
  }
  let renewing = false;
  const timer = setIntervalObject(async () => {
    if (renewing || controller.signal.aborted) return;
    renewing = true;
    try {
      const current = await request(endpoint);
      if (current.spec?.holderIdentity !== identity)
        throw new Error(`Kubernetes Lease ${name} changed owners`);
      lease = await request(endpoint, {
        method: "PATCH",
        body: {
          metadata: { resourceVersion: current.metadata.resourceVersion },
          spec: leaseSpec(identity, durationSeconds, kubernetesTimestamp(now()), current.spec),
        },
      });
    } catch (error) {
      controller.abort(new Error(`Kubernetes Lease ${name} renewal failed`, { cause: error }));
      clearIntervalObject(timer);
    } finally {
      renewing = false;
    }
  }, renewEveryMs);
  return {
    signal: controller.signal,
    release: async () => {
      clearIntervalObject(timer);
      if (controller.signal.aborted) return;
      try {
        const current = await request(endpoint);
        if (current.spec?.holderIdentity !== identity) return;
        await request(endpoint, {
          method: "DELETE",
          body: {
            apiVersion: "v1",
            kind: "DeleteOptions",
            preconditions: {
              resourceVersion: current.metadata.resourceVersion,
              uid: current.metadata.uid,
            },
          },
        });
      } catch (error) {
        if (error.status !== 404) throw error;
      }
    },
  };
}
