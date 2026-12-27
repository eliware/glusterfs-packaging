import { test, expect, jest } from "@jest/globals";
import acquireKubernetesLease from "../../../src/conductor/kubernetes/lease.mjs";

const base = () => {
  let lease;
  let revision = 0;
  const request = jest.fn(async (_url, options = {}) => {
    if (options.method === "POST") {
      if (lease) {
        const error = new Error("conflict");
        error.status = 409;
        throw error;
      }
      lease = {
        metadata: { resourceVersion: "1", uid: "uid-1" },
        spec: options.body.spec,
      };
      return lease;
    }
    if (options.method === "PATCH") {
      revision += 1;
      lease = {
        ...lease,
        metadata: { ...lease.metadata, resourceVersion: String(revision + 1) },
        spec: options.body.spec,
      };
      return lease;
    }
    if (options.method === "DELETE") {
      lease = null;
      return null;
    }
    if (!lease) {
      const error = new Error("missing");
      error.status = 404;
      throw error;
    }
    return lease;
  });
  const intervals = new Map();
  let nextInterval = 0;
  const setIntervalObject = jest.fn((callback) => {
    nextInterval += 1;
    intervals.set(nextInterval, callback);
    return nextInterval;
  });
  const clearIntervalObject = jest.fn((id) => intervals.delete(id));
  return {
    request,
    intervals,
    setIntervalObject,
    clearIntervalObject,
    seed: (value) => {
      lease = value;
    },
    current: () => lease,
  };
};

const input = (values = {}) => ({
  request: values.request,
  namespace: "conductor",
  name: "gluster-packaging",
  identity: "pod-a",
  now: () => Date.parse("2026-12-25T00:00:00.000Z"),
  setIntervalObject: values.setIntervalObject,
  clearIntervalObject: values.clearIntervalObject,
  ...values,
});

test("creates, renews, and conditionally deletes its Lease", async () => {
  const fake = base();
  const lease = await acquireKubernetesLease(input(fake));
  expect(fake.current().spec).toMatchObject({ holderIdentity: "pod-a", leaseDurationSeconds: 90 });
  const renew = fake.intervals.get(1);
  await renew();
  expect(fake.current().spec.renewTime).toBe("2026-12-25T00:00:00.000000Z");
  await lease.release();
  expect(fake.current()).toBeNull();
  expect(fake.clearIntervalObject).toHaveBeenCalledWith(1);
});

test("formats nonzero milliseconds as a valid fractional RFC3339 timestamp", async () => {
  const fake = base();
  const instant = Date.parse("2026-12-25T00:00:00.123Z");
  const lease = await acquireKubernetesLease(input({ ...fake, now: () => instant }));
  const timestamp = fake.current().spec.renewTime;
  expect(timestamp).toBe("2026-12-25T00:00:00.123000Z");
  expect(Date.parse(timestamp)).toBe(instant);
  await lease.release();
});

test("rejects an active owner and takes over an expired Lease", async () => {
  const active = base();
  active.seed({
    metadata: { resourceVersion: "9", uid: "uid-9" },
    spec: {
      holderIdentity: "pod-b",
      leaseDurationSeconds: 90,
      renewTime: "2026-12-25T00:00:00.000Z",
      leaseTransitions: 4,
    },
  });
  await expect(acquireKubernetesLease(input(active))).rejects.toThrow("held by another conductor");
  const expired = base();
  expired.seed({
    metadata: { resourceVersion: "9", uid: "uid-9" },
    spec: {
      holderIdentity: "pod-b",
      leaseDurationSeconds: 90,
      renewTime: "2026-12-24T23:57:00.000Z",
      leaseTransitions: 4,
    },
  });
  const lease = await acquireKubernetesLease(input(expired));
  expect(expired.current().spec).toMatchObject({ holderIdentity: "pod-a", leaseTransitions: 5 });
  await lease.release();
  const withoutRenewTime = base();
  withoutRenewTime.seed({
    metadata: { resourceVersion: "3", uid: "uid-3" },
    spec: { holderIdentity: "pod-b", leaseDurationSeconds: 0, acquireTime: "bad" },
  });
  const fallbackLease = await acquireKubernetesLease(input(withoutRenewTime));
  expect(withoutRenewTime.current().spec.leaseTransitions).toBe(1);
  await fallbackLease.release();
  const emptyLease = base();
  emptyLease.seed({
    metadata: { resourceVersion: "2", uid: "uid-2" },
    spec: { holderIdentity: "pod-b" },
  });
  const recovered = await acquireKubernetesLease(input(emptyLease));
  await recovered.release();
  const sameOwner = base();
  sameOwner.seed({
    metadata: { resourceVersion: "7", uid: "uid-7" },
    spec: { holderIdentity: "pod-a", leaseDurationSeconds: 90, renewTime: "bad" },
  });
  const reentered = await acquireKubernetesLease(input(sameOwner));
  await reentered.release();
});

test("aborts when renewal fails or the Lease changes owners", async () => {
  const fake = base();
  const lease = await acquireKubernetesLease(input(fake));
  const renew = fake.intervals.get(1);
  fake.seed({ ...fake.current(), spec: { ...fake.current().spec, holderIdentity: "pod-b" } });
  await renew();
  await renew();
  expect(lease.signal.aborted).toBe(true);
  expect(lease.signal.reason.cause.message).toBe(
    "Kubernetes Lease gluster-packaging changed owners",
  );
  expect(fake.clearIntervalObject).toHaveBeenCalledWith(1);
  await lease.release();
});

test("handles release races and validates the Lease settings", async () => {
  const fake = base();
  const lease = await acquireKubernetesLease(input(fake));
  fake.seed({ ...fake.current(), spec: { ...fake.current().spec, holderIdentity: "pod-b" } });
  await expect(lease.release()).resolves.toBeUndefined();
  await expect(acquireKubernetesLease(input({ ...base(), namespace: "" }))).rejects.toThrow(
    "identity is incomplete",
  );
  await expect(
    acquireKubernetesLease(input({ ...base(), durationSeconds: 3, renewEveryMs: 3000 })),
  ).rejects.toThrow("renewal interval");
  const missing = base();
  await expect(
    acquireKubernetesLease(
      input({
        ...missing,
        request: async () => {
          throw new Error("denied");
        },
      }),
    ),
  ).rejects.toThrow("denied");
  const defaults = base();
  const defaultLease = await acquireKubernetesLease({
    request: defaults.request,
    namespace: "conductor",
    name: "gluster-packaging",
    identity: "pod-default",
  });
  await defaultLease.release();
  const concurrent = base();
  const active = await acquireKubernetesLease(input(concurrent));
  const renew = concurrent.intervals.get(1);
  let resumeRequest;
  let blocked = true;
  concurrent.request.mockImplementation(async (url, options = {}) => {
    if (!options.method && url.endsWith("/leases/gluster-packaging") && blocked) {
      blocked = false;
      await new Promise((resolve) => {
        resumeRequest = resolve;
      });
    }
    return concurrent.current();
  });
  const firstRenew = renew();
  await Promise.resolve();
  await renew();
  resumeRequest();
  await firstRenew;
  await active.release();
  for (const status of [404, 500]) {
    let calls = 0;
    const releaseFailure = await acquireKubernetesLease({
      request: async (_url, options = {}) => {
        if (options.method === "POST")
          return {
            metadata: { resourceVersion: "1", uid: "uid-1" },
            spec: options.body.spec,
          };
        calls += 1;
        if (calls === 1)
          return {
            metadata: { resourceVersion: "1", uid: "uid-1" },
            spec: { holderIdentity: "pod-a" },
          };
        const error = new Error("delete failed");
        error.status = status;
        throw error;
      },
      namespace: "conductor",
      name: `release-${status}`,
      identity: "pod-a",
      setIntervalObject: () => 1,
      clearIntervalObject: jest.fn(),
    });
    if (status === 404) await expect(releaseFailure.release()).resolves.toBeUndefined();
    else await expect(releaseFailure.release()).rejects.toThrow("delete failed");
  }
});
