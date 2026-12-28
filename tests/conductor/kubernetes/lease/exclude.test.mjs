import { expect, jest, test } from "@jest/globals";
import excludeKubernetesLease from "../../../../src/conductor/kubernetes/lease/exclude.mjs";

test("marks the Lease with a worker exclusion using resourceVersion", async () => {
  const request = jest
    .fn()
    .mockResolvedValueOnce({ metadata: { resourceVersion: "7", annotations: { owner: "team" } } })
    .mockResolvedValueOnce({});
  const stopRenewal = jest.fn();
  await expect(
    excludeKubernetesLease({
      request,
      endpoint: "/lease/buildkit-a",
      name: "buildkit-a",
      identity: "1234567890124",
      reason: "BuildKit process exit is uncertain",
      stopRenewal,
      now: () => Date.parse("2026-12-25T00:00:00.000Z"),
    }),
  ).resolves.toContain("buildkit-a excluded");
  expect(stopRenewal).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenNthCalledWith(2, "/lease/buildkit-a", {
    method: "PATCH",
    body: {
      metadata: {
        resourceVersion: "7",
        annotations: {
          owner: "team",
          "eliware.io/build-worker-exclusion": expect.stringContaining(
            "BuildKit process exit is uncertain",
          ),
        },
      },
    },
  });
});

test("rejects missing and oversized exclusion reasons", async () => {
  const values = {
    request: jest.fn(),
    endpoint: "/lease/buildkit-a",
    name: "buildkit-a",
    identity: "1234567890124",
    stopRenewal: jest.fn(),
  };
  await expect(excludeKubernetesLease({ ...values, reason: " " })).rejects.toThrow(
    "requires a short reason",
  );
  await expect(excludeKubernetesLease({ ...values, reason: "x".repeat(257) })).rejects.toThrow(
    "requires a short reason",
  );
  expect(values.request).not.toHaveBeenCalled();
});
