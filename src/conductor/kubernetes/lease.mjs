import startKubernetesLeaseRenewal from "./renewal.mjs";
import releaseKubernetesLease from "./release.mjs";
import acquireLeaseResource from "./lease/acquire.mjs";
import createKubernetesLeasePolicy from "./lease/policy.mjs";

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
  if (!Number.isSafeInteger(durationSeconds) || durationSeconds < 3 || durationSeconds > 2147483647)
    throw new Error("CONDUCTOR_KUBERNETES_LEASE_SECONDS must be an integer from 3 to 2147483647");
  if (!Number.isSafeInteger(renewEveryMs) || renewEveryMs < 1 || renewEveryMs > 2147483647)
    throw new Error("CONDUCTOR_KUBERNETES_RENEW_MS must be an integer from 1 to 2147483647");
  if (renewEveryMs >= durationSeconds * 1000)
    throw new Error("Kubernetes Lease renewal interval must be shorter than its duration");
  const { endpoint, timestamp, createSpec } = await acquireLeaseResource({
    request,
    namespace,
    name,
    identity,
    durationSeconds,
    now,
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
    });
  } catch (error) {
    try {
      await releaseKubernetesLease({
        request,
        endpoint,
        identity,
        controller,
        stopRenewal: () => {},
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
        name,
        timestamp,
      }),
  };
}
