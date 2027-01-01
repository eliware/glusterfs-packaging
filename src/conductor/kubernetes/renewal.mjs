import policy from "./lease/policy.mjs";
const { isExpired } = policy();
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
}) {
  let renewing = false;
  const timer = setIntervalObject(async () => {
    if (renewing || controller.signal.aborted) return;
    renewing = true;
    try {
      const current = await request(endpoint);
      if (current.spec?.holderIdentity !== identity)
        throw new Error(`Kubernetes Lease ${name} changed owners`);
      const time = timestamp();
      if (isExpired(current, () => Date.parse(time)))
        throw new Error(`Kubernetes Lease ${name} expired`);
      await request(endpoint, {
        method: "PATCH",
        body: {
          metadata: { resourceVersion: current.metadata.resourceVersion },
          spec: createSpec(time, current.spec),
        },
      });
    } catch (error) {
      controller.abort(new Error(`Kubernetes Lease ${name} renewal failed`, { cause: error }));
      clearIntervalObject(timer);
    } finally {
      renewing = false;
    }
  }, renewEveryMs);
  return () => clearIntervalObject(timer);
}
