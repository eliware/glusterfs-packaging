import startKubernetesLeaseRenewal from "./renewal.mjs";
import releaseKubernetesLease from "./release.mjs";
import acquireLeaseResource from "./lease/acquire.mjs";
import createKubernetesLeasePolicy from "./lease/policy.mjs";
import excludeKubernetesLease from "./lease/exclude.mjs";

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
  sharedWorkerLease = false,
}) {
  if (!namespace || !name || !identity) throw new Error("Kubernetes Lease identity is incomplete");
  if (durationSeconds < 3 || renewEveryMs >= durationSeconds * 1000)
    throw new Error("Kubernetes Lease renewal interval must be shorter than its duration");
  const { endpoint, timestamp, createSpec } = await acquireLeaseResource({
    request,
    namespace,
    name,
    identity,
    durationSeconds,
    now,
    sharedWorkerLease,
  });
  const { isExpired } = createKubernetesLeasePolicy();
  const verify = async () => {
    const current = await request(endpoint);
    if (current.spec?.holderIdentity !== identity)
      throw new Error(`Kubernetes Lease ${name} changed owners`);
    const serverNow = request.serverNow?.();
    const currentTime = Number.isFinite(serverNow) ? serverNow : now();
    if (isExpired(current, () => currentTime)) throw new Error(`Kubernetes Lease ${name} expired`);
    return current;
  };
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
      createSpec,
      timestamp,
      sharedWorkerLease,
    });
  } catch (error) {
    try {
      await releaseKubernetesLease({
        request,
        endpoint,
        identity,
        controller,
        stopRenewal: () => {},
        sharedWorkerLease,
        name,
      });
    } catch (releaseError) {
      throw new AggregateError([error, releaseError], `Kubernetes Lease ${name} cleanup failed`);
    }
    throw error;
  }
  return {
    signal: controller.signal,
    verify: async () => {
      try {
        return await verify();
      } catch (error) {
        controller.abort(error);
        throw error;
      }
    },
    release: () =>
      releaseKubernetesLease({
        request,
        endpoint,
        identity,
        controller,
        stopRenewal,
        sharedWorkerLease,
        name,
        timestamp,
      }),
    exclude: (reason) =>
      excludeKubernetesLease({
        request,
        endpoint,
        name,
        identity,
        reason,
        stopRenewal,
        now,
        sharedWorkerLease,
      }),
    abandon: () => stopRenewal(),
  };
}
