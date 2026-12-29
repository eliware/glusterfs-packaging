import updateSharedWorkerLease from "./lease/shared-worker.mjs";

export default function startKubernetesLeaseRenewal({
  request,
  endpoint,
  identity,
  name,
  renewEveryMs,
  controller,
  setIntervalObject,
  clearIntervalObject,
  createSpec,
  timestamp,
  sharedWorkerLease = false,
}) {
  let renewing = false;
  const timer = setIntervalObject(async () => {
    if (renewing || controller.signal.aborted) return;
    renewing = true;
    try {
      if (sharedWorkerLease) {
        await updateSharedWorkerLease({
          request,
          endpoint,
          name,
          identity,
          update: (current) => ({ spec: createSpec(timestamp(), current.spec) }),
        });
      } else {
        const current = await request(endpoint);
        if (current.spec?.holderIdentity !== identity)
          throw new Error(`Kubernetes Lease ${name} changed owners`);
        await request(endpoint, {
          method: "PATCH",
          body: {
            metadata: { resourceVersion: current.metadata.resourceVersion },
            spec: createSpec(timestamp(), current.spec),
          },
        });
      }
    } catch (error) {
      controller.abort(new Error(`Kubernetes Lease ${name} renewal failed`, { cause: error }));
      clearIntervalObject(timer);
    } finally {
      renewing = false;
    }
  }, renewEveryMs);
  return () => clearIntervalObject(timer);
}
