import { expect, jest, test } from "@jest/globals";
import startKubernetesLeaseRenewal from "../../../src/conductor/kubernetes/renewal.mjs";

const setup = (overrides = {}) => {
  let callback;
  const controller = new AbortController();
  const request = jest.fn(async () => ({
    metadata: { resourceVersion: "7" },
    spec: {
      holderIdentity: "pod-a",
      acquireTime: "2026-12-27T08:29:30Z",
      leaseDurationSeconds: 90,
      leaseTransitions: 2,
    },
  }));
  const setIntervalObject = jest.fn((run) => {
    callback = run;
    return 9;
  });
  const clearIntervalObject = jest.fn();
  const stop = startKubernetesLeaseRenewal({
    request,
    endpoint: "/lease",
    identity: "pod-a",
    name: "packaging",
    renewEveryMs: 30_000,
    controller,
    setIntervalObject,
    clearIntervalObject,
    createSpec: (timestamp, previous) => ({ ...previous, renewTime: timestamp }),
    timestamp: () => "2026-12-27T08:30:00Z",
    ...overrides,
  });
  return { callback: () => callback(), controller, request, clearIntervalObject, stop };
};

test("renews the Lease and stops its timer", async () => {
  const input = setup();
  await input.callback();
  expect(input.request).toHaveBeenNthCalledWith(2, "/lease", {
    method: "PATCH",
    body: {
      metadata: { resourceVersion: "7" },
      spec: {
        holderIdentity: "pod-a",
        acquireTime: "2026-12-27T08:29:30Z",
        leaseDurationSeconds: 90,
        leaseTransitions: 2,
        renewTime: "2026-12-27T08:30:00Z",
      },
    },
  });
  input.stop();
  expect(input.clearIntervalObject).toHaveBeenCalledWith(9);
});

test("aborts and clears the timer when the Lease changes owners", async () => {
  const current = { metadata: { resourceVersion: "7" }, spec: { holderIdentity: "pod-b" } };
  const input = setup({ request: jest.fn(async () => current) });
  await input.callback();
  expect(input.controller.signal.aborted).toBe(true);
  expect(input.controller.signal.reason.cause.message).toBe(
    "Kubernetes Lease packaging changed owners",
  );
  expect(input.clearIntervalObject).toHaveBeenCalledWith(9);
});

test("aborts when a renewal request fails", async () => {
  const input = setup({ request: jest.fn(async () => Promise.reject(new Error("unavailable"))) });
  await input.callback();
  expect(input.controller.signal.reason.cause.message).toBe("unavailable");
  expect(input.clearIntervalObject).toHaveBeenCalledWith(9);
});

test("skips a concurrent renewal and an already aborted Lease", async () => {
  let resumeRequest;
  let waiting = true;
  const request = jest.fn(async () => {
    if (waiting) {
      waiting = false;
      await new Promise((resolve) => {
        resumeRequest = resolve;
      });
    }
    return {
      metadata: { resourceVersion: "7" },
      spec: {
        holderIdentity: "pod-a",
        acquireTime: "2026-12-27T08:29:30Z",
        leaseDurationSeconds: 90,
      },
    };
  });
  const input = setup({ request });
  const first = input.callback();
  await Promise.resolve();
  await input.callback();
  expect(request).toHaveBeenCalledTimes(1);
  resumeRequest();
  await first;
  input.controller.abort();
  await input.callback();
  expect(request).toHaveBeenCalledTimes(2);
});
test("aborts without a patch at the exact expiry time", async () => {
  const input = setup({ timestamp: () => "2026-12-27T08:31:00Z" });
  await input.callback();
  expect(input.request).toHaveBeenCalledTimes(1);
  expect(input.controller.signal.reason.cause.message).toContain("expired");
  expect(input.clearIntervalObject).toHaveBeenCalledWith(9);
});
