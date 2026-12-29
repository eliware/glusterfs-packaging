import { expect, jest, test } from "@jest/globals";
import loadBuildWorkers from "../../../src/conductor/workers/config.mjs";

const worker = (overrides = {}) => ({
  id: "buildkit-a",
  endpoint: "tcp://buildkit-a.example.org:1234",
  namespace: "packaging",
  leaseName: "buildkit-a",
  serverName: "buildkit-a.example.org",
  builderDigest: `sha256:${"a".repeat(64)}`,
  leaseDurationSeconds: 90,
  renewEveryMs: 30_000,
  maxAttempts: 4,
  retryDelayMs: 1_000,
  caFile: "/secrets/buildkit/ca.pem",
  certFile: "/secrets/buildkit/client.pem",
  keyFile: "/secrets/buildkit/client-key.pem",
  ...overrides,
});

const load = (workers, overrides = {}) => {
  const content = typeof workers === "string" ? workers : JSON.stringify(workers);
  const readFile = jest.fn(async (file) => (file === "/config/workers.json" ? content : "cert"));
  return {
    readFile,
    promise: loadBuildWorkers({
      environment: { CONDUCTOR_BUILD_WORKERS_CONFIG_FILE: "/config/workers.json", ...overrides },
      readFile,
    }),
  };
};

test("loads worker endpoints, Lease limits, and readable mutual TLS files", async () => {
  const { promise, readFile } = load([worker()]);
  await expect(promise).resolves.toEqual([
    expect.objectContaining({
      id: "buildkit-a",
      endpoint: "tcp://buildkit-a.example.org:1234",
      namespace: "packaging",
      leaseName: "buildkit-a",
      serverName: "buildkit-a.example.org",
      builderDigest: `sha256:${"a".repeat(64)}`,
      leaseDurationSeconds: 90,
      renewEveryMs: 30_000,
      maxAttempts: 4,
      retryDelayMs: 1_000,
      caFile: "/secrets/buildkit/ca.pem",
      certFile: "/secrets/buildkit/client.pem",
      keyFile: "/secrets/buildkit/client-key.pem",
    }),
  ]);
  expect(readFile).toHaveBeenCalledTimes(4);
});

test("requires a file with valid worker JSON", async () => {
  await expect(loadBuildWorkers({ environment: {}, readFile: jest.fn() })).rejects.toThrow(
    "CONDUCTOR_BUILD_WORKERS_CONFIG_FILE is required",
  );
  await expect(load("not-json").promise).rejects.toThrow("must contain valid JSON");
  await expect(load([]).promise).rejects.toThrow("at least one worker");
  await expect(load(["worker"]).promise).rejects.toThrow("must be an object");
});

test("rejects duplicate or unsafe worker identities and endpoints", async () => {
  await expect(load([worker({ id: "" })]).promise).rejects.toThrow("requires id");
  await expect(load([worker({ id: 42 })]).promise).rejects.toThrow("requires id");
  await expect(load([worker(), worker()]).promise).rejects.toThrow("id is duplicated");
  await expect(load([worker({ id: "Bad ID" })]).promise).rejects.toThrow("invalid id");
  await expect(load([worker({ endpoint: "bad" })]).promise).rejects.toThrow("TCP URL");
  await expect(load([worker({ endpoint: "unix:///run/buildkit.sock" })]).promise).rejects.toThrow(
    "TCP URL",
  );
  await expect(load([worker({ namespace: "Bad Namespace" })]).promise).rejects.toThrow(
    "invalid Lease namespace",
  );
  await expect(load([worker({ leaseName: "Bad Name" })]).promise).rejects.toThrow(
    "invalid Lease name",
  );
  await expect(load([worker({ serverName: "bad/name" })]).promise).rejects.toThrow(
    "invalid TLS server name",
  );
  await expect(load([worker({ builderDigest: "latest" })]).promise).rejects.toThrow(
    "invalid builder digest",
  );
});

test("rejects endpoint and Lease conflicts in both directions", async () => {
  await expect(
    load([worker({ id: "buildkit-a" }), worker({ id: "buildkit-b", leaseName: "buildkit-b" })])
      .promise,
  ).rejects.toThrow("shares an endpoint with buildkit-a");
  await expect(
    load([
      worker({ id: "buildkit-a" }),
      worker({ id: "buildkit-b", endpoint: "tcp://buildkit-b.example.org:1234" }),
    ]).promise,
  ).rejects.toThrow("shares Lease packaging/buildkit-a with buildkit-a");
});

test("normalizes DNS case and rejects ambiguous endpoint components", async () => {
  await expect(
    load([
      worker(),
      worker({
        id: "buildkit-b",
        endpoint: "tcp://BUILDKIT-A.example.org:1234",
        leaseName: "buildkit-b",
      }),
    ]).promise,
  ).rejects.toThrow("shares an endpoint with buildkit-a");
  for (const endpoint of [
    "tcp://user@buildkit-a.example.org:1234",
    "tcp://buildkit-a.example.org:1234/path",
    "tcp://buildkit-a.example.org:1234?mode=x",
    "tcp://buildkit-a.example.org:1234#fragment",
    "tcp://buildkit..example.org:1234",
    "tcp://-buildkit.example.org:1234",
  ])
    await expect(load([worker({ endpoint })]).promise).rejects.toThrow("ambiguous components");
});

test("requires valid Lease time limits and readable absolute TLS file paths", async () => {
  await expect(load([worker({ leaseDurationSeconds: 2 })]).promise).rejects.toThrow(
    "invalid Lease duration",
  );
  await expect(load([worker({ renewEveryMs: 90_000 })]).promise).rejects.toThrow(
    "invalid renewal interval",
  );
  await expect(load([worker({ maxAttempts: 0 })]).promise).rejects.toThrow("invalid attempt limit");
  await expect(load([worker({ retryDelayMs: 0 })]).promise).rejects.toThrow("invalid retry delay");
  await expect(load([worker({ retryDelayMs: 60_001 })]).promise).rejects.toThrow(
    "invalid retry delay",
  );
  for (const keyFile of ["relative.pem", "/secrets/key,other.pem", "/secrets/key\n.pem"])
    await expect(load([worker({ keyFile })]).promise).rejects.toThrow("absolute file path");
  const unreadableRead = jest.fn(async (file) => {
    if (file === "/secrets/buildkit/client-key.pem") throw new Error("denied");
    return "cert";
  });
  await expect(
    loadBuildWorkers({
      environment: { CONDUCTOR_BUILD_WORKERS_CONFIG_FILE: "/config/workers.json" },
      readFile: jest.fn(async (file) =>
        file === "/config/workers.json" ? JSON.stringify([worker()]) : unreadableRead(file),
      ),
    }),
  ).rejects.toThrow("keyFile must be readable");
});
