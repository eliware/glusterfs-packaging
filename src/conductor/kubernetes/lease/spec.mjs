export default function createKubernetesLeasePolicy() {
  const leaseSpec = (identity, durationSeconds, timestamp, previous = {}) => ({
    holderIdentity: identity,
    leaseDurationSeconds: durationSeconds,
    acquireTime: previous.acquireTime || timestamp,
    renewTime: timestamp,
    leaseTransitions: previous.leaseTransitions || 0,
  });
  const isExpired = (lease, now) => {
    const renewed = Date.parse(lease.spec?.renewTime || lease.spec?.acquireTime || "");
    const duration = Number(lease.spec?.leaseDurationSeconds || 0) * 1000;
    return !Number.isFinite(renewed) || now() - renewed >= duration;
  };
  const timestamp = (time) =>
    new Date(time)
      .toISOString()
      .replace(/\.(\d{3})Z$/, (_, milliseconds) => `.${milliseconds}000Z`);
  return { leaseSpec, isExpired, timestamp };
}
