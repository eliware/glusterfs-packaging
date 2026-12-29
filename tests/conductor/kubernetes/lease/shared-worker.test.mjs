import { expect, jest, test } from "@jest/globals";
import updateSharedWorkerLease from "../../../../src/conductor/kubernetes/lease/shared-worker.mjs";
import createSharedWorkerApi from "../../../../test-fixtures/shared-worker-api.mjs";

const { names, now, workers, createApi, reserve } = createSharedWorkerApi();

const lease = () => ({
  apiVersion: "coordination.k8s.io/v1",
  kind: "Lease",
  metadata: {
    name: "buildkit-1",
    namespace: "arc-build",
    uid: "uid-1",
    resourceVersion: "4",
    labels: { owner: "arc" },
    annotations: { note: "preserve" },
  },
  spec: { holderIdentity: "1234", leaseTransitions: 2 },
});

test("replaces the full Lease and retains its UID and unrelated metadata", async () => {
  const current = lease();
  const request = jest
    .fn()
    .mockResolvedValueOnce(current)
    .mockResolvedValueOnce({ ...current, spec: { ...current.spec, renewTime: "now" } });
  await updateSharedWorkerLease({
    request,
    endpoint: "/leases/buildkit-1",
    name: "buildkit-1",
    identity: "1234",
    update: (object) => ({ spec: { ...object.spec, renewTime: "now" } }),
  });
  expect(request).toHaveBeenNthCalledWith(2, "/leases/buildkit-1", {
    method: "PUT",
    body: {
      ...current,
      metadata: { ...current.metadata },
      spec: { ...current.spec, renewTime: "now" },
    },
  });
});

test("re-reads after conflict and refuses to update a new owner", async () => {
  const first = lease();
  const changed = {
    ...first,
    metadata: { ...first.metadata, resourceVersion: "5" },
    spec: { holderIdentity: "other" },
  };
  const conflict = Object.assign(new Error("conflict"), { status: 409 });
  const request = jest
    .fn()
    .mockResolvedValueOnce(first)
    .mockRejectedValueOnce(conflict)
    .mockResolvedValueOnce(changed);
  await expect(
    updateSharedWorkerLease({
      request,
      endpoint: "/leases/buildkit-1",
      name: "buildkit-1",
      identity: "1234",
      update: (object) => ({ spec: object.spec }),
    }),
  ).rejects.toThrow("changed owners");
  expect(request).toHaveBeenCalledTimes(3);
});

test("reports missing shared Leases and never creates them", async () => {
  const request = jest.fn(async () => {
    throw Object.assign(new Error("missing"), { status: 404 });
  });
  await expect(
    updateSharedWorkerLease({
      request,
      endpoint: "/leases/buildkit-1",
      name: "buildkit-1",
      identity: "1234",
      update: (object) => ({ spec: object.spec }),
    }),
  ).rejects.toThrow("Shared BuildKit worker Lease buildkit-1 is missing");
  expect(request).toHaveBeenCalledTimes(1);
});

test("reports other read errors without retrying", async () => {
  const request = jest.fn(async () => {
    throw Object.assign(new Error("forbidden"), { status: 403 });
  });
  await expect(
    updateSharedWorkerLease({
      request,
      endpoint: "/leases/buildkit-1",
      name: "buildkit-1",
      identity: "1234",
      update: (object) => ({ spec: object.spec }),
    }),
  ).rejects.toThrow("forbidden");
  expect(request).toHaveBeenCalledTimes(1);
});

test("stops when an exclusion marker exists and bounds PUT conflict retries", async () => {
  const excluded = lease();
  excluded.metadata.annotations["eliware.io/build-worker-exclusion"] = "uncertain";
  const excludedRequest = jest.fn(async () => excluded);
  await expect(
    updateSharedWorkerLease({
      request: excludedRequest,
      endpoint: "/leases/buildkit-1",
      name: "buildkit-1",
      identity: "1234",
      update: (object) => ({ spec: object.spec }),
    }),
  ).rejects.toThrow("excludes a worker");
  expect(excludedRequest).toHaveBeenCalledTimes(1);

  const conflict = Object.assign(new Error("conflict"), { status: 409 });
  const request = jest.fn(async (_url, options = {}) => {
    if (options.method) throw conflict;
    return lease();
  });
  await expect(
    updateSharedWorkerLease({
      request,
      endpoint: "/leases/buildkit-1",
      name: "buildkit-1",
      identity: "1234",
      update: (object) => ({ spec: object.spec }),
    }),
  ).rejects.toBe(conflict);
  expect(request).toHaveBeenCalledTimes(6);
});
test("uses only GET and PUT for all three shared Leases and preserves each UID", async () => {
  const api = createApi();
  for (const worker of workers) {
    const reservation = await reserve(api, [worker]);
    expect(api.objects.get(worker.leaseName).spec.holderIdentity).toBe(reservation.identity);
    await reservation.verify();
    await reservation.release();
    expect(api.objects.get(worker.leaseName).metadata.uid).toBe(
      `uid-${names.indexOf(worker.leaseName) + 1}`,
    );
    expect(api.objects.get(worker.leaseName).metadata.labels).toEqual({ owner: "arc" });
    expect(api.objects.get(worker.leaseName).metadata.annotations.note).toBe("preserve");
    expect(api.objects.get(worker.leaseName).spec.holderIdentity).toBe("");
    const reused = await reserve(api, [worker]);
    await reused.release();
  }
  expect(api.calls.every(({ method }) => ["GET", "PUT"].includes(method))).toBe(true);
  expect(new Set(api.calls.map(({ name }) => name))).toEqual(new Set(names));
});

test("renews through a conditional PUT", async () => {
  const api = createApi();
  let renewal;
  const reservation = await reserve(api, [workers[0]], {
    onInterval: (callback) => {
      renewal = callback;
    },
  });
  const putsBefore = api.calls.filter(({ method }) => method === "PUT").length;
  await renewal();
  expect(api.calls.filter(({ method }) => method === "PUT")).toHaveLength(putsBefore + 1);
  expect(api.calls.some(({ method }) => method === "PATCH")).toBe(false);
  await reservation.release();
});

test("rejects a missing Lease and does not create it", async () => {
  const api = createApi();
  api.objects.delete("buildkit-1");
  await expect(reserve(api, [workers[0]])).rejects.toMatchObject({
    cause: expect.objectContaining({
      message: "Shared BuildKit worker Lease buildkit-1 is missing",
    }),
  });
  expect(api.calls.map(({ method }) => method)).toEqual(["GET"]);
});

test("claims a preexisting Lease with an empty spec", async () => {
  const api = createApi();
  api.objects.get("buildkit-1").spec = {};
  const reservation = await reserve(api, [workers[0]]);
  expect(api.objects.get("buildkit-1").spec.holderIdentity).toBe(reservation.identity);
  expect(api.objects.get("buildkit-1").metadata.uid).toBe("uid-1");
  await reservation.release();
});

test("rejects an active foreign owner and allows an expired owner takeover", async () => {
  const api = createApi();
  api.objects.get("buildkit-1").spec = {
    holderIdentity: "arc-owner",
    leaseDurationSeconds: 90,
    renewTime: new Date(now).toISOString(),
    leaseTransitions: 4,
  };
  await expect(reserve(api, [workers[0]])).rejects.toThrow(
    "blocked after 1 worker reservation attempts",
  );
  api.objects.get("buildkit-1").spec.renewTime = new Date(now - 180_000).toISOString();
  const reservation = await reserve(api, [workers[0]]);
  expect(api.objects.get("buildkit-1").spec.leaseTransitions).toBe(5);
  await reservation.release();
});

test("rechecks ownership after a conflict and bounds repeated conflicts", async () => {
  const api = createApi();
  api.conflictOnce();
  const reservation = await reserve(api, [workers[0]]);
  expect(api.calls.filter(({ method }) => method === "PUT")).toHaveLength(2);
  await reservation.release();

  const lost = createApi();
  lost.conflictOnce((objects, name) => {
    objects.get(name).spec.holderIdentity = "arc-owner";
    objects.get(name).spec.renewTime = new Date(now).toISOString();
  });
  await expect(reserve(lost, [workers[0]])).rejects.toThrow(
    "blocked after 1 worker reservation attempts",
  );
  expect(lost.calls.filter(({ method }) => method === "PUT")).toHaveLength(1);
});

test("cancels verification after ownership loss and keeps uncertain workers excluded", async () => {
  const api = createApi();
  const reservation = await reserve(api, [workers[0]]);
  api.objects.get("buildkit-1").spec.holderIdentity = "arc-owner";
  await expect(reservation.verify()).rejects.toThrow("changed owners");
  expect(reservation.signal.aborted).toBe(true);

  const uncertain = createApi();
  const active = await reserve(uncertain, [workers[0]]);
  await active.exclude("termination is uncertain");
  await expect(reserve(uncertain, [workers[0]])).rejects.toThrow("excludes a worker");
});

test("does not release a Lease after another client owns it", async () => {
  const api = createApi();
  const reservation = await reserve(api, [workers[0]]);
  api.objects.get("buildkit-1").spec.holderIdentity = "arc-owner";
  const putsBefore = api.calls.filter(({ method }) => method === "PUT").length;
  await reservation.release();
  expect(api.calls.filter(({ method }) => method === "PUT")).toHaveLength(putsBefore);
  expect(api.objects.get("buildkit-1").spec.holderIdentity).toBe("arc-owner");
});
