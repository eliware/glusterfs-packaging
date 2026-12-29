import { jest } from "@jest/globals";
import acquireKubernetesLease from "../src/conductor/kubernetes/lease.mjs";
import reserveBuildWorker from "../src/conductor/workers/reserve.mjs";

const names = ["buildkit-1", "buildkit-2", "buildkit-3"];
const now = Date.parse("2026-12-29T00:00:00.000Z");
const endpoint = (name) => `/apis/coordination.k8s.io/v1/namespaces/arc-build/leases/${name}`;
const workers = names.map((leaseName, index) => ({
  id: `worker-${index + 1}`,
  endpoint: `tcp://buildkit-${index + 1}.example.org:1234`,
  namespace: "arc-build",
  leaseName,
  leaseDurationSeconds: 90,
  renewEveryMs: 30_000,
  maxAttempts: 1,
  retryDelayMs: 1,
}));

const createApi = () => {
  const objects = new Map(
    names.map((name, index) => [
      name,
      {
        apiVersion: "coordination.k8s.io/v1",
        kind: "Lease",
        metadata: {
          name,
          namespace: "arc-build",
          uid: `uid-${index + 1}`,
          resourceVersion: "1",
          labels: { owner: "arc" },
          annotations: { note: "preserve" },
        },
        spec: {
          holderIdentity: "",
          leaseDurationSeconds: 90,
          renewTime: new Date(now - 180_000).toISOString(),
          leaseTransitions: 4,
        },
      },
    ]),
  );
  const calls = [];
  let conflicts = 0;
  let onConflict;
  const request = jest.fn(async (url, options = {}) => {
    const name = url.split("/").at(-1);
    calls.push({ name, method: options.method || "GET", body: options.body });
    if (!names.includes(name)) throw new Error(`unexpected Lease ${name}`);
    if (url !== endpoint(name)) throw new Error(`unexpected endpoint ${url}`);
    if (options.method && options.method !== "PUT")
      throw Object.assign(new Error(`${options.method} is forbidden`), { status: 403 });
    let current = objects.get(name);
    if (!current) throw Object.assign(new Error("missing"), { status: 404 });
    if (!options.method) return structuredClone(current);
    if (options.body.metadata.resourceVersion !== current.metadata.resourceVersion)
      throw Object.assign(new Error("conflict"), { status: 409 });
    if (conflicts > 0) {
      conflicts -= 1;
      current = {
        ...current,
        metadata: {
          ...current.metadata,
          resourceVersion: String(Number(current.metadata.resourceVersion) + 1),
        },
      };
      objects.set(name, current);
      onConflict?.(objects, name);
      throw Object.assign(new Error("conflict"), { status: 409 });
    }
    const next = structuredClone(options.body);
    next.metadata.resourceVersion = String(Number(current.metadata.resourceVersion) + 1);
    objects.set(name, next);
    return structuredClone(next);
  });
  request.serverNow = () => now;
  return {
    request,
    calls,
    objects,
    conflictOnce: (callback) => {
      conflicts = 1;
      onConflict = callback;
    },
  };
};

const reserve = (api, list = workers, setup = {}) => {
  let sequence = 0;
  let timerId = 0;
  let clock = now;
  return reserveBuildWorker({
    lane: "el10-stable",
    workers: list,
    request: api.request,
    createReservationId: () => String(++sequence),
    now: () => clock,
    sleep: async () => {
      clock += 3_600_000;
    },
    ...setup,
    acquireLease: (options) =>
      acquireKubernetesLease({
        ...options,
        now: () => now,
        setIntervalObject: (callback) => {
          timerId += 1;
          setup.onInterval?.(callback);
          return timerId;
        },
        clearIntervalObject: () => {},
      }),
  });
};

export default function createSharedWorkerApi() {
  return { names, now, workers, endpoint, createApi, reserve };
}
