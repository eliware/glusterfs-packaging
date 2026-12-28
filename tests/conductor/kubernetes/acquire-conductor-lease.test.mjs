import { test, expect, jest } from "@jest/globals";
import acquireConductorLease from "../../../src/conductor/kubernetes/acquire-conductor-lease.mjs";

test("skips Lease creation outside Kubernetes", async () => {
  const env = jest.fn((_name, fallback) => fallback);
  const acquireKubernetesLease = jest.fn();
  await expect(
    acquireConductorLease({
      env,
      readFile: jest.fn(),
      createKubernetesClient: jest.fn(),
      acquireKubernetesLease,
      createReservationId: () => "42",
      controller: new AbortController(),
    }),
  ).resolves.toBeNull();
  expect(acquireKubernetesLease).not.toHaveBeenCalled();
});

test("loads the service token and acquires a named Kubernetes Lease", async () => {
  const values = { KUBERNETES_SERVICE_HOST: "10.0.0.1", HOSTNAME: "conductor-pod" };
  const env = jest.fn((name, fallback) => values[name] ?? fallback);
  const readFile = jest.fn(async () => " service-token \n");
  const request = jest.fn();
  const createKubernetesClient = jest.fn(() => request);
  const acquireKubernetesLease = jest.fn(async () => ({ signal: new AbortController().signal }));
  await acquireConductorLease({
    env,
    readFile,
    createKubernetesClient,
    acquireKubernetesLease,
    createReservationId: () => "42",
    controller: new AbortController(),
  });
  expect(readFile).toHaveBeenCalledWith(
    "/var/run/secrets/kubernetes.io/serviceaccount/token",
    "utf8",
  );
  expect(createKubernetesClient).toHaveBeenCalledWith({
    apiRoot: "https://10.0.0.1:443",
    token: "service-token",
  });
  expect(acquireKubernetesLease).toHaveBeenCalledWith(
    expect.objectContaining({
      request,
      namespace: "default",
      name: "gluster-packaging-conductor",
      identity: "42",
      durationSeconds: 90,
      renewEveryMs: 30_000,
    }),
  );
});

test("honors explicit Lease configuration", async () => {
  const values = {
    KUBERNETES_SERVICE_HOST: "10.0.0.2",
    CONDUCTOR_KUBERNETES_TOKEN_FILE: "/token",
    CONDUCTOR_KUBERNETES_API: "https://api.example",
    CONDUCTOR_KUBERNETES_NAMESPACE: "packaging",
    CONDUCTOR_KUBERNETES_LEASE_NAME: "lease-name",
    CONDUCTOR_KUBERNETES_LEASE_SECONDS: "120",
    CONDUCTOR_KUBERNETES_RENEW_MS: "20000",
  };
  const request = jest.fn();
  const acquireKubernetesLease = jest.fn(async () => ({}));
  await acquireConductorLease({
    env: jest.fn((name, fallback) => values[name] ?? fallback),
    readFile: jest.fn(async () => "token"),
    createKubernetesClient: jest.fn(() => request),
    acquireKubernetesLease,
    createReservationId: () => "43",
    controller: new AbortController(),
  });
  expect(acquireKubernetesLease).toHaveBeenCalledWith(
    expect.objectContaining({
      request,
      namespace: "packaging",
      name: "lease-name",
      identity: "43",
      durationSeconds: 120,
      renewEveryMs: 20_000,
    }),
  );
});

test("rejects a non-Snowflake conductor Lease holder identity", async () => {
  await expect(
    acquireConductorLease({
      env: jest.fn((name, fallback) =>
        name === "KUBERNETES_SERVICE_HOST" ? "10.0.0.3" : fallback,
      ),
      readFile: jest.fn(async () => "token"),
      createKubernetesClient: jest.fn(() => jest.fn()),
      acquireKubernetesLease: jest.fn(),
      createReservationId: () => "fixed-hostname",
      controller: new AbortController(),
    }),
  ).rejects.toThrow("decimal Snowflake string");
});
