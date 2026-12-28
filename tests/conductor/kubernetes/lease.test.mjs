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
        metadata: {
          ...lease.metadata,
          ...options.body.metadata,
          annotations: options.body.metadata.annotations || lease.metadata.annotations,
          resourceVersion: String(revision + 1),
        },
        spec: options.body.spec || lease.spec,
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
  const lease = await acquireKubernetesLease(input(fake));
  expect(fake.current().spec).toMatchObject({ holderIdentity: "pod-a", leaseDurationSeconds: 90 });
  expect(fake.setIntervalObject).toHaveBeenCalledTimes(1);
  await expect(lease.verify()).resolves.toBe(fake.current());
});

test("abandons an uncertain operation and leaves the Lease until expiry", async () => {
  const fake = base();
  const lease = await acquireKubernetesLease(input(fake));
  lease.abandon();
  expect(fake.clearIntervalObject).toHaveBeenCalledWith(1);
  expect(fake.current().spec.holderIdentity).toBe("pod-a");
  expect(fake.request).not.toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({ method: "DELETE" }),
  );
});

test("excludes a worker after uncertain termination and preserves its Lease", async () => {
  const fake = base();
  const lease = await acquireKubernetesLease(input(fake));
  await expect(lease.exclude("BuildKit termination is uncertain")).resolves.toContain("excluded");
  expect(fake.current().metadata.annotations["eliware.io/build-worker-exclusion"]).toContain(
    "BuildKit termination is uncertain",
  );
  await lease.release();
  expect(fake.current()).not.toBeNull();
  expect(fake.request).not.toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({ method: "DELETE" }),
  );
});

test("aborts the Lease when verification finds a different owner", async () => {
  const fake = base();
  const lease = await acquireKubernetesLease(input(fake));
  fake.seed({ ...fake.current(), spec: { ...fake.current().spec, holderIdentity: "pod-b" } });
  await expect(lease.verify()).rejects.toThrow("changed owners");
  expect(lease.signal.aborted).toBe(true);
});

test("rejects an expired Lease and uses API server time when available", async () => {
  const fake = base();
  const lease = await acquireKubernetesLease(input(fake));
  fake.request.serverNow = () => Date.parse("2026-12-25T00:00:00.000Z");
  await expect(lease.verify()).resolves.toBe(fake.current());
  fake.seed({
    ...fake.current(),
    spec: {
      ...fake.current().spec,
      renewTime: "2026-12-24T00:00:00.000Z",
      leaseDurationSeconds: 3,
    },
  });
  await expect(lease.verify()).rejects.toThrow("expired");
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
