import { expect, jest, test } from "@jest/globals";
import createLifecycleClient from "../../../../src/conductor/kubernetes/lifecycle/client.mjs";

test("creates the Kubernetes client from the configured service account token", async () => {
  const read = jest.fn(async () => " token-value\n");
  const client = jest.fn(() => ({ request: true }));
  await expect(
    createLifecycleClient({
      environment: {
        CONDUCTOR_KUBERNETES_TOKEN_FILE: "/token",
        CONDUCTOR_KUBERNETES_API: "https://api.example:6443",
      },
      read,
      client,
    }),
  ).resolves.toEqual({ request: true });
  expect(read).toHaveBeenCalledWith("/token", "utf8");
  expect(client).toHaveBeenCalledWith({
    apiRoot: "https://api.example:6443",
    token: "token-value",
  });
});

test("uses default Kubernetes service account settings", async () => {
  const client = jest.fn();
  await createLifecycleClient({
    environment: {},
    read: async () => "token",
    client,
  });
  expect(client).toHaveBeenCalledWith({
    apiRoot: "https://kubernetes.default.svc:443",
    token: "token",
  });
});

test("stops when the service account token cannot be read", async () => {
  await expect(
    createLifecycleClient({
      environment: {},
      read: async () => {
        throw new Error("missing token");
      },
      client: jest.fn(),
    }),
  ).rejects.toThrow("missing token");
});
