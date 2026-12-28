import { afterEach, expect, jest, test } from "@jest/globals";

const values = new Map();
const env = jest.fn((name, fallback) => values.get(name) ?? fallback);
const check = jest.fn();
class DockerHubUnavailableError extends Error {}
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({ default: (() => ({ env }))()["env"] }));
jest.unstable_mockModule("../../src/docker-hub/quota/errors.mjs", () => ({
  DockerHubUnavailableError: (() => ({
    checkDockerHubRateLimit: check,
    DockerHubUnavailableError,
  }))()["DockerHubUnavailableError"],
}));
jest.unstable_mockModule("../../src/docker-hub/quota/check-rate-limit.mjs", () => ({
  default: (() => ({
    checkDockerHubRateLimit: check,
    DockerHubUnavailableError,
  }))()["checkDockerHubRateLimit"],
}));
const { default: preflight } = await import("../../src/docker-hub/preflight.mjs");
afterEach(() => {
  values.clear();
  env.mockClear();
  check.mockReset();
});

test("checks references with configured rate limit", async () => {
  const result = { remaining: 30 };
  check.mockResolvedValue(result);
  await expect(preflight(["alpine"], jest.fn())).resolves.toBe(result);
  expect(check).toHaveBeenCalledWith(["alpine"], globalThis.fetch, { minimumRemaining: 24 });
});

test("uses configured retry policy when Docker Hub is unavailable", async () => {
  values.set("CONDUCTOR_DOCKERHUB_ATTEMPTS", "2");
  values.set("CONDUCTOR_DOCKERHUB_BACKOFF_MS", "0");
  check.mockRejectedValueOnce(new DockerHubUnavailableError("offline")).mockResolvedValue("ready");
  await expect(preflight(["alpine"], jest.fn())).resolves.toBe("ready");
});

test("reports an invalid retry configuration", async () => {
  values.set("CONDUCTOR_DOCKERHUB_ATTEMPTS", "0");
  await expect(preflight([], jest.fn())).rejects.toThrow(
    "Docker Hub preflight retry loop ended unexpectedly",
  );
});
