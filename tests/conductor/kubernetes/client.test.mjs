import { test, expect, jest } from "@jest/globals";
import createKubernetesClient from "../../../src/conductor/kubernetes/client.mjs";

test("sends authenticated JSON requests and returns JSON or text results", async () => {
  const fetchObject = jest
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({ items: [] }),
    })
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: { get: () => "text/plain" },
      text: async () => "logs",
    })
    .mockResolvedValueOnce({ ok: true, status: 204 })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ fallback: true }) });
  const request = createKubernetesClient({ apiRoot: "https://kube", token: "token", fetchObject });
  await expect(request("/jobs", { method: "POST", body: { value: 1 } })).resolves.toEqual({
    items: [],
  });
  expect(fetchObject).toHaveBeenNthCalledWith(
    1,
    "https://kube/jobs",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ value: 1 }),
      headers: expect.objectContaining({
        Authorization: "Bearer token",
        "Content-Type": "application/json",
      }),
    }),
  );
  await expect(request("/log")).resolves.toBe("logs");
  await expect(request("/job", { method: "DELETE" })).resolves.toBeNull();
  await expect(request("/fallback")).resolves.toEqual({ fallback: true });
});

test("requires the API and token and reports failed responses", async () => {
  expect(() => createKubernetesClient({ token: "token" })).toThrow("CONDUCTOR_KUBERNETES_API");
  expect(() => createKubernetesClient({ apiRoot: "https://kube" })).toThrow(
    "service account token",
  );
  const request = createKubernetesClient({
    apiRoot: "https://kube",
    token: "token",
    fetchObject: async () => ({ ok: false, status: 403 }),
  });
  await expect(request("/jobs")).rejects.toThrow("HTTP 403");
});

test("sends merge patch content type for Kubernetes PATCH requests", async () => {
  const fetchObject = jest.fn(async () => ({ ok: true, status: 204 }));
  const request = createKubernetesClient({ apiRoot: "https://kube", token: "token", fetchObject });
  await request("/leases/example", { method: "PATCH", body: { spec: { holderIdentity: "run" } } });
  expect(fetchObject).toHaveBeenCalledWith(
    "https://kube/leases/example",
    expect.objectContaining({
      method: "PATCH",
      headers: expect.objectContaining({ "Content-Type": "application/merge-patch+json" }),
    }),
  );
});

test("tracks API server time from response headers", async () => {
  const fetchObject = jest.fn(async () => ({
    ok: true,
    status: 200,
    headers: {
      get: (name) => (name === "date" ? "Sun, 27 Dec 2026 12:00:00 GMT" : "application/json"),
    },
    json: async () => ({}),
  }));
  const request = createKubernetesClient({ apiRoot: "https://kube", token: "token", fetchObject });
  expect(request.serverNow()).toBeUndefined();
  await request("/leases/example");
  expect(request.serverNow()).toBeGreaterThanOrEqual(Date.parse("Sun, 27 Dec 2026 12:00:00 GMT"));
});

test("bounds Kubernetes API requests and preserves Lease cancellation", async () => {
  const controller = new AbortController();
  let receivedSignal;
  const fetchObject = jest.fn(async (_url, options) => {
    receivedSignal = options.signal;
    return {
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({}),
    };
  });
  const request = createKubernetesClient({
    apiRoot: "https://kube",
    token: "token",
    fetchObject,
    requestTimeoutMs: 10_000,
  });
  await request("/leases/example", { signal: controller.signal });
  controller.abort(new Error("lease lost"));
  expect(receivedSignal.aborted).toBe(true);
});
