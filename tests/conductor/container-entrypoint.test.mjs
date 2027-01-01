import { afterEach, expect, test, jest } from "@jest/globals";
import path from "node:path";
const defaultRun = jest.fn(async () => {});
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({ default: defaultRun }));
const { default: startConductorContainer } =
  await import("../../src/conductor/container-entrypoint.mjs");

const envNames = ["KUBERNETES_SERVICE_HOST", "NODE_EXTRA_CA_CERTS"];
const previousEnv = Object.fromEntries(envNames.map((name) => [name, process.env[name]]));
afterEach(() => {
  defaultRun.mockClear();
  for (const name of envNames) {
    if (previousEnv[name] === undefined) delete process.env[name];
    else process.env[name] = previousEnv[name];
  }
});

test("starts the service with the standard Node executable", async () => {
  await startConductorContainer({ environment: {}, run: defaultRun });
  expect(defaultRun).toHaveBeenCalledWith(
    process.execPath,
    [path.resolve("bin/conductor/service.mjs")],
    { stream: true, env: {} },
  );
});

test("uses the default environment when no overrides are passed", async () => {
  delete process.env.KUBERNETES_SERVICE_HOST;
  delete process.env.NODE_EXTRA_CA_CERTS;
  await startConductorContainer();
  expect(defaultRun).toHaveBeenCalledWith(
    process.execPath,
    [path.resolve("bin/conductor/service.mjs")],
    { stream: true, env: process.env },
  );
});

test("adds the Kubernetes service account CA for API calls", async () => {
  const environment = { KUBERNETES_SERVICE_HOST: "10.0.0.1" };
  const run = jest.fn(async () => {});
  await startConductorContainer({ prepareSigning: jest.fn(), environment, run });
  expect(environment.NODE_EXTRA_CA_CERTS).toBe(
    "/var/run/secrets/kubernetes.io/serviceaccount/ca.crt",
  );
  expect(run).toHaveBeenCalledWith(process.execPath, [path.resolve("bin/conductor/service.mjs")], {
    stream: true,
    env: environment,
  });
});

test("keeps an explicit Kubernetes CA path", async () => {
  const environment = {
    KUBERNETES_SERVICE_HOST: "10.0.0.1",
    NODE_EXTRA_CA_CERTS: "/custom/cluster-ca.crt",
  };
  await startConductorContainer({
    prepareSigning: jest.fn(),
    environment,
    run: jest.fn(async () => {}),
  });
  expect(environment.NODE_EXTRA_CA_CERTS).toBe("/custom/cluster-ca.crt");
});

test("forwards cancellation to the child process", async () => {
  const shutdown = new AbortController();
  await startConductorContainer({ shutdown, environment: {}, run: defaultRun });
  expect(defaultRun.mock.calls[0][2].signal).toBe(shutdown.signal);
});
test("stops before starting a service with invalid credentials", async () => {
  await expect(
    startConductorContainer({ environment: { RPM_SIGNING_KEY: "invalid" } }),
  ).rejects.toThrow("fingerprint");
  expect(defaultRun).not.toHaveBeenCalled();
});
