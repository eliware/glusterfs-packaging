import startKubernetesLeaseRenewal from "./renewal.mjs";
import releaseKubernetesLease from "./release.mjs";
import acquireLeaseResource from "./lease/acquire.mjs";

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
  const { endpoint, timestamp, createSpec } = await acquireLeaseResource({
    request,
    namespace,
    name,
    identity,
    durationSeconds,
    now,
  });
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
