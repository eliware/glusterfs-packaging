import { expect, jest, test } from "@jest/globals";
import requestDockerHubQuotaManifest from "../../../src/docker-hub/quota/manifest.mjs";

test("requests a Docker Hub manifest with the bearer token", async () => {
  const response = { status: 200 };
  const fetch = jest.fn(async () => response);
  await expect(requestDockerHubQuotaManifest(fetch, "access")).resolves.toBe(response);
  expect(fetch.mock.calls[0][1]).toMatchObject({
    method: "HEAD",
    headers: { Authorization: "Bearer access" },
  });
});

test("reports manifest transport failures", async () => {
  await expect(
    requestDockerHubQuotaManifest(async () => {
      throw new Error("offline");
    }, "access"),
  ).rejects.toMatchObject({ code: "DOCKER_HUB_UNAVAILABLE" });
});
