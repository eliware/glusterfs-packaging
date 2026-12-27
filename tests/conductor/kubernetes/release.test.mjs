import { expect, jest, test } from "@jest/globals";
import releaseKubernetesLease from "../../../src/conductor/kubernetes/release.mjs";

const input = (overrides = {}) => ({
  request: jest.fn(async () => ({
    metadata: { resourceVersion: "2", uid: "uid-1" },
    spec: { holderIdentity: "pod-a" },
  })),
  endpoint: "/leases/gluster-packaging",
  identity: "pod-a",
  controller: new AbortController(),
  stopRenewal: jest.fn(),
  ...overrides,
});

test("stops renewal and conditionally deletes the owned Lease", async () => {
  const values = input();
  await releaseKubernetesLease(values);
  expect(values.stopRenewal).toHaveBeenCalledTimes(1);
  expect(values.request).toHaveBeenLastCalledWith(values.endpoint, {
    method: "DELETE",
    body: {
      apiVersion: "v1",
      kind: "DeleteOptions",
      preconditions: { resourceVersion: "2", uid: "uid-1" },
    },
  });
});

test("leaves a Lease owned by another conductor", async () => {
  const values = input({
    request: jest.fn(async () => ({ spec: { holderIdentity: "pod-b" } })),
  });
  await releaseKubernetesLease(values);
  expect(values.request).toHaveBeenCalledTimes(1);
});

test("ignores missing Leases and reports other release failures", async () => {
  const missing = new Error("missing");
  missing.status = 404;
  await expect(
    releaseKubernetesLease(
      input({
        request: jest.fn(async () => {
          throw missing;
        }),
      }),
    ),
  ).resolves.toBeUndefined();
  await expect(
    releaseKubernetesLease(
      input({
        request: jest.fn(async () => {
          throw new Error("denied");
        }),
      }),
    ),
  ).rejects.toThrow("denied");
});

test("does not request an aborted Lease", async () => {
  const controller = new AbortController();
  controller.abort();
  const values = input({ controller });
  await releaseKubernetesLease(values);
  expect(values.stopRenewal).toHaveBeenCalledTimes(1);
  expect(values.request).not.toHaveBeenCalled();
});
