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

test("retries an unavailable service and applies the configured delay", async () => {
  values.set("CONDUCTOR_DOCKERHUB_ATTEMPTS", "2");
  values.set("CONDUCTOR_DOCKERHUB_BACKOFF_MS", "0");
  values.set("CONDUCTOR_DOCKERHUB_MIN_REMAINING", "8");
  check.mockRejectedValueOnce(new DockerHubUnavailableError("offline")).mockResolvedValue("ready");
  const log = jest.fn();
  await expect(preflight(["alpine"], log)).resolves.toBe("ready");
  expect(log).toHaveBeenCalledWith("Docker Hub preflight retry", "attempt=2/2 wait=0s");
  expect(check).toHaveBeenLastCalledWith(["alpine"], globalThis.fetch, { minimumRemaining: 8 });
});

test("does not retry other failures or the final unavailable attempt", async () => {
  const failure = new Error("bad response");
  check.mockRejectedValue(failure);
  await expect(preflight([], jest.fn())).rejects.toBe(failure);
  values.set("CONDUCTOR_DOCKERHUB_ATTEMPTS", "1");
  const unavailable = new DockerHubUnavailableError("offline");
  check.mockRejectedValue(unavailable);
  await expect(preflight([], jest.fn())).rejects.toBe(unavailable);
});

test("reports an invalid retry configuration", async () => {
  values.set("CONDUCTOR_DOCKERHUB_ATTEMPTS", "0");
  await expect(preflight([], jest.fn())).rejects.toThrow(
    "Docker Hub preflight retry loop ended unexpectedly",
  );
});
