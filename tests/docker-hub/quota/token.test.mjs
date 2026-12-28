import { expect, jest, test } from "@jest/globals";
import requestDockerHubQuotaToken from "../../../src/docker-hub/quota/token.mjs";

test("requests and returns an authenticated Docker Hub token", async () => {
  const fetch = jest.fn(async () => ({ ok: true, json: async () => ({ token: "access" }) }));
  await expect(requestDockerHubQuotaToken(fetch, "Basic credentials")).resolves.toBe("access");
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Basic credentials");
});

test("reports token transport and HTTP failures", async () => {
  await expect(
    requestDockerHubQuotaToken(async () => {
      throw new Error("offline");
    }, "Basic x"),
  ).rejects.toMatchObject({ code: "DOCKER_HUB_UNAVAILABLE" });
  await expect(
    requestDockerHubQuotaToken(async () => ({ ok: false, status: 503 }), "Basic x"),
  ).rejects.toMatchObject({ code: "DOCKER_HUB_UNAVAILABLE", retryAfterSeconds: 30 });
});
