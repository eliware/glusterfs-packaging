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

test("creates its Lease and starts renewal", async () => {
  const fake = base();
  await acquireKubernetesLease(input(fake));
  expect(fake.current().spec).toMatchObject({ holderIdentity: "pod-a", leaseDurationSeconds: 90 });
  expect(fake.setIntervalObject).toHaveBeenCalledTimes(1);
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
  await acquireKubernetesLease(input(expired));
  expect(expired.request).toHaveBeenCalledWith(
    expect.stringContaining("/leases/gluster-packaging"),
    expect.objectContaining({
      method: "PATCH",
      body: { metadata: { resourceVersion: "9" }, spec: expect.any(Object) },
    }),
  );
  expect(expired.current().spec).toMatchObject({ holderIdentity: "pod-a", leaseTransitions: 5 });
  const withoutRenewTime = base();
  withoutRenewTime.seed({
    metadata: { resourceVersion: "3", uid: "uid-3" },
    spec: { holderIdentity: "pod-b", leaseDurationSeconds: 0, acquireTime: "bad" },
  });
  await acquireKubernetesLease(input(withoutRenewTime));
  expect(withoutRenewTime.current().spec.leaseTransitions).toBe(1);
  const emptyLease = base();
  emptyLease.seed({
    metadata: { resourceVersion: "2", uid: "uid-2" },
    spec: { holderIdentity: "pod-b" },
  });
  await acquireKubernetesLease(input(emptyLease));
  const sameOwner = base();
  sameOwner.seed({
    metadata: { resourceVersion: "7", uid: "uid-7" },
    spec: { holderIdentity: "pod-a", leaseDurationSeconds: 90, renewTime: "bad" },
  });
  await acquireKubernetesLease(input(sameOwner));
});

test("validates the Lease settings", async () => {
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
});

test("releases a created Lease when renewal setup fails", async () => {
  const fake = base();
  await expect(
    acquireKubernetesLease(
      input({
        ...fake,
        setIntervalObject: () => {
          throw new Error("timer unavailable");
        },
      }),
    ),
  ).rejects.toThrow("timer unavailable");
  expect(fake.current()).toBeNull();
  expect(fake.request).toHaveBeenCalledWith(
    expect.stringContaining("/leases/gluster-packaging"),
    expect.objectContaining({ method: "DELETE" }),
  );
});

test("reports Lease cleanup failure after renewal setup fails", async () => {
  const fake = base();
  const originalRequest = fake.request.getMockImplementation();
  fake.request.mockImplementation(async (url, options = {}) => {
    if (options.method === "DELETE") throw new Error("delete denied");
    return originalRequest(url, options);
  });
  await expect(
    acquireKubernetesLease(
      input({
        ...fake,
        setIntervalObject: () => {
          throw new Error("timer unavailable");
        },
      }),
    ),
  ).rejects.toMatchObject({
    message: "Kubernetes Lease gluster-packaging cleanup failed",
    errors: [expect.objectContaining({ message: "timer unavailable" }), expect.any(Error)],
  });
});

test("does not take over another Lease without API server time", async () => {
  const active = base();
  active.seed({
    metadata: { resourceVersion: "9" },
    spec: {
      holderIdentity: "pod-b",
      leaseDurationSeconds: 90,
      renewTime: "2026-12-24T23:57:00.000Z",
    },
  });
  const request = Object.assign(active.request, { serverNow: () => undefined });
  await expect(acquireKubernetesLease(input({ ...active, request }))).rejects.toThrow(
    "expiry cannot be checked without API server time",
  );
  expect(active.request).not.toHaveBeenCalledWith(
    expect.stringContaining("/leases/gluster-packaging"),
    expect.objectContaining({ method: "PATCH" }),
  );
});

test("timestamps a Lease takeover when the API returns the expired Lease", async () => {
  const expired = base();
  expired.seed({
    metadata: { resourceVersion: "9" },
    spec: {
      holderIdentity: "pod-b",
      leaseDurationSeconds: 90,
      renewTime: "2026-12-24T23:57:00.000Z",
    },
  });
  let time = Date.parse("2026-12-25T00:00:00.000Z");
  const request = Object.assign(
    jest.fn(async (url, options = {}) => {
      const result = await expired.request(url, options);
      if (!options.method && url.includes("/leases/")) time += 5_000;
      return result;
    }),
    { serverNow: () => time },
  );
  await acquireKubernetesLease(input({ ...expired, request }));
  expect(expired.current().spec.renewTime).toBe("2026-12-25T00:00:05.000000Z");
});
