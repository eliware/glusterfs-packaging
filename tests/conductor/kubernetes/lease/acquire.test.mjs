import { expect, jest, test } from "@jest/globals";
import acquireLeaseResource from "../../../../src/conductor/kubernetes/lease/acquire.mjs";

const createLease = (values = {}) => ({
  metadata: { resourceVersion: "9" },
  spec: {
    holderIdentity: "pod-b",
    leaseDurationSeconds: 90,
    renewTime: "2026-12-24T23:57:00.000Z",
    leaseTransitions: 4,
  },
  ...values,
});
const setup = (lease) => {
  let current = lease;
  const request = jest.fn(async (_url, options = {}) => {
    if (options.method === "POST") {
      if (current) throw Object.assign(new Error("conflict"), { status: 409 });
      current = { metadata: { resourceVersion: "1" }, spec: options.body.spec };
      return current;
    }
    if (options.method === "PATCH") {
      current = { ...current, spec: options.body.spec };
      return current;
    }
    return current;
  });
  request.serverNow = () => Date.parse("2026-12-25T00:00:00.000Z");
  return { request, current: () => current };
};
const input = (request) => ({
  request,
  namespace: "conductor",
  name: "gluster-packaging",
  identity: "pod-a",
  durationSeconds: 90,
  now: () => Date.parse("2026-12-25T00:00:00.000Z"),
});

test("creates a Lease and takes over an expired Lease", async () => {
  const fresh = setup(null);
  await acquireLeaseResource(input(fresh.request));
  expect(fresh.current().spec.holderIdentity).toBe("pod-a");
  const expired = setup(createLease());
  const result = await acquireLeaseResource(input(expired.request));
  expect(expired.current().spec).toMatchObject({ holderIdentity: "pod-a", leaseTransitions: 5 });
  expect(result.endpoint).toContain("/leases/gluster-packaging");
});

test("rejects active Lease owners and missing API time", async () => {
  const activeLease = createLease({
    spec: {
      holderIdentity: "pod-b",
      leaseDurationSeconds: 90,
      renewTime: "2026-12-25T00:00:00.000Z",
    },
  });
  const active = setup(activeLease);
  await expect(acquireLeaseResource(input(active.request))).rejects.toThrow(
    "held by another conductor",
  );
  const unknownTime = setup(createLease());
  unknownTime.request.serverNow = () => undefined;
  await expect(acquireLeaseResource(input(unknownTime.request))).rejects.toThrow(
    "without API server time",
  );
});

test("does not take over an excluded Lease after it expires", async () => {
  const excluded = setup(
    createLease({
      metadata: {
        resourceVersion: "9",
        annotations: { "eliware.io/build-worker-exclusion": "uncertain termination" },
      },
    }),
  );
  await expect(acquireLeaseResource(input(excluded.request))).rejects.toThrow(
    "excludes a worker after uncertain termination",
  );
  expect(excluded.request.mock.calls.some(([, options]) => options?.method === "PATCH")).toBe(
    false,
  );
});

test("keeps the same owner and increments takeover count when renewal time is missing", async () => {
  const same = setup(createLease({ spec: { holderIdentity: "pod-a", leaseDurationSeconds: 90 } }));
  await acquireLeaseResource(input(same.request));
  expect(same.current().spec.leaseTransitions).toBe(1);
  const noRenewTime = setup(
    createLease({ spec: { holderIdentity: "pod-b", leaseDurationSeconds: 0 } }),
  );
  await acquireLeaseResource(input(noRenewTime.request));
  expect(noRenewTime.current().spec.leaseTransitions).toBe(1);
  const localTime = setup(createLease());
  delete localTime.request.serverNow;
  await acquireLeaseResource(input(localTime.request));
  expect(localTime.current().spec.holderIdentity).toBe("pod-a");
});

test("reads an existing shared Lease and propagates non-404 read errors", async () => {
  const denied = Object.assign(new Error("denied"), { status: 403 });
  const request = jest.fn(async () => {
    throw denied;
  });
  await expect(acquireLeaseResource({ ...input(request), sharedWorkerLease: true })).rejects.toBe(
    denied,
  );
  expect(request).toHaveBeenCalledTimes(1);
});

test("retries shared Lease conflicts with a fresh read and bounds retries", async () => {
  const current = createLease({
    metadata: {
      name: "gluster-packaging",
      namespace: "conductor",
      resourceVersion: "9",
      uid: "uid",
    },
    spec: {
      holderIdentity: "pod-b",
      leaseDurationSeconds: 90,
      renewTime: "2026-12-24T23:57:00.000Z",
      leaseTransitions: 4,
    },
  });
  const conflict = Object.assign(new Error("conflict"), { status: 409 });
  const request = jest.fn(async (_url, options = {}) => {
    if (!options.method) return current;
    throw conflict;
  });
  request.serverNow = () => Date.parse("2026-12-25T00:00:00.000Z");
  await expect(acquireLeaseResource({ ...input(request), sharedWorkerLease: true })).rejects.toBe(
    conflict,
  );
  expect(request).toHaveBeenCalledTimes(6);
});

test("accepts an unowned and same-identity precreated shared Lease with PUT", async () => {
  const current = createLease({
    metadata: {
      name: "gluster-packaging",
      namespace: "conductor",
      resourceVersion: "9",
      uid: "uid",
    },
    spec: { holderIdentity: "pod-a", leaseDurationSeconds: 90, leaseTransitions: 2 },
  });
  const request = jest.fn(async (_url, options = {}) =>
    options.method === "PUT" ? options.body : current,
  );
  request.serverNow = () => Date.parse("2026-12-25T00:00:00.000Z");
  await acquireLeaseResource({ ...input(request), sharedWorkerLease: true });
  expect(request).toHaveBeenNthCalledWith(2, expect.stringContaining("/leases/gluster-packaging"), {
    method: "PUT",
    body: expect.objectContaining({ metadata: expect.objectContaining({ uid: "uid" }) }),
  });
});
