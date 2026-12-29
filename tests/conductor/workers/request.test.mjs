import { expect, jest, test } from "@jest/globals";
import createBuildWorkerRequest from "../../../src/conductor/workers/request.mjs";

const setup = (environment = {}) => {
  const request = jest.fn();
  const readFile = jest.fn(async () => " token ");
  const createKubernetesClient = jest.fn(() => request);
  return {
    request,
    readFile,
    createKubernetesClient,
    promise: createBuildWorkerRequest({ environment, readFile, createKubernetesClient }),
  };
};

test("creates the worker Lease client from the configured Kubernetes service", async () => {
  const { promise, readFile, createKubernetesClient, request } = setup({
    KUBERNETES_SERVICE_HOST: "10.0.0.1",
    KUBERNETES_SERVICE_PORT_HTTPS: "6443",
  });
  await expect(promise).resolves.toBe(request);
  expect(readFile).toHaveBeenCalledWith(
    "/var/run/secrets/kubernetes.io/serviceaccount/token",
    "utf8",
  );
  expect(createKubernetesClient).toHaveBeenCalledWith({
    apiRoot: "https://10.0.0.1:6443",
    token: "token",
  });
});

test("accepts an explicit local API and token path", async () => {
  const { promise, readFile, createKubernetesClient, request } = setup({
    CONDUCTOR_KUBERNETES_API: "https://kubernetes.example.org:6443",
    CONDUCTOR_KUBERNETES_TOKEN_FILE: "/secrets/token",
  });
  await expect(promise).resolves.toBe(request);
  expect(readFile).toHaveBeenCalledWith("/secrets/token", "utf8");
  expect(createKubernetesClient).toHaveBeenCalledWith({
    apiRoot: "https://kubernetes.example.org:6443",
    token: "token",
  });
});

test("rejects missing or unsafe API configuration and empty tokens", async () => {
  await expect(setup().promise).rejects.toThrow("CONDUCTOR_KUBERNETES_API is required");
  await expect(setup({ CONDUCTOR_KUBERNETES_API: "not a URL" }).promise).rejects.toThrow(
    "must be an HTTPS URL",
  );
  for (const apiRoot of [
    "http://kubernetes.example.org",
    "https://user:pass@kubernetes.example.org",
    "https://kubernetes.example.org/#fragment",
    "https://kubernetes.example.org/prefix",
    "https://kubernetes.example.org?target=other",
  ])
    await expect(setup({ CONDUCTOR_KUBERNETES_API: apiRoot }).promise).rejects.toThrow(
      "must be an HTTPS origin",
    );
  const emptyToken = createBuildWorkerRequest({
    environment: { CONDUCTOR_KUBERNETES_API: "https://kubernetes.example.org" },
    readFile: jest.fn(async () => "  "),
    createKubernetesClient: jest.fn(),
  });
  await expect(emptyToken).rejects.toThrow("Kubernetes service token is required");
});
