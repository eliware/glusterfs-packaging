import { expect, jest, test } from "@jest/globals";
import retryDockerHubPreflight from "../../../src/docker-hub/quota/retry.mjs";
import { DockerHubUnavailableError } from "../../../src/docker-hub/quota/errors.mjs";

test("retries unavailable checks with bounded backoff and returns success", async () => {
  const check = jest
    .fn()
    .mockRejectedValueOnce(new DockerHubUnavailableError("offline"))
    .mockResolvedValue("ready");
  const log = jest.fn();
  const sleep = jest.fn(async () => {});
  await expect(
    retryDockerHubPreflight({ attempts: 2, backoffMs: 5_000, log, sleep, check }),
  ).resolves.toBe("ready");
  expect(sleep).toHaveBeenCalledWith(5_000);
  expect(log).toHaveBeenCalledWith("Docker Hub preflight retry", "attempt=2/2 wait=5s");
});

test("does not retry other errors and rejects zero attempts", async () => {
  const failure = new Error("bad response");
  await expect(
    retryDockerHubPreflight({
      attempts: 2,
      backoffMs: 1,
      log: jest.fn(),
      sleep: jest.fn(),
      check: async () => {
        throw failure;
      },
    }),
  ).rejects.toBe(failure);
  await expect(
    retryDockerHubPreflight({
      attempts: 0,
      backoffMs: 1,
      log: jest.fn(),
      sleep: jest.fn(),
      check: jest.fn(),
    }),
  ).rejects.toThrow("loop ended unexpectedly");
});

test("does not retry a final unavailable error and caps the delay", async () => {
  const unavailable = new DockerHubUnavailableError("offline");
  await expect(
    retryDockerHubPreflight({
      attempts: 1,
      backoffMs: 1,
      log: jest.fn(),
      sleep: jest.fn(),
      check: async () => {
        throw unavailable;
      },
    }),
  ).rejects.toBe(unavailable);
  const check = jest
    .fn()
    .mockRejectedValueOnce(new DockerHubUnavailableError("offline"))
    .mockResolvedValue("ready");
  const sleep = jest.fn(async () => {});
  await retryDockerHubPreflight({ attempts: 2, backoffMs: 50_000, log: jest.fn(), sleep, check });
  expect(sleep).toHaveBeenCalledWith(30_000);
});
