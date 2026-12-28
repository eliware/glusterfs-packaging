import { expect, test } from "@jest/globals";
import readKubernetesResponse from "../../../src/conductor/kubernetes/response.mjs";

test("decodes JSON, text, and empty Kubernetes responses", async () => {
  await expect(
    readKubernetesResponse({ ok: true, status: 200, json: async () => ({ ok: true }) }),
  ).resolves.toEqual({ ok: true });
  await expect(
    readKubernetesResponse({
      ok: true,
      status: 200,
      headers: { get: () => "text/plain" },
      text: async () => "logs",
    }),
  ).resolves.toBe("logs");
  await expect(readKubernetesResponse({ ok: true, status: 204 })).resolves.toBeNull();
});

test("preserves the HTTP status on Kubernetes errors", async () => {
  await expect(readKubernetesResponse({ ok: false, status: 403 })).rejects.toMatchObject({
    message: "Kubernetes API request failed with HTTP 403",
    status: 403,
  });
});
