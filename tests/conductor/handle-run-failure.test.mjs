import { test, expect, jest } from "@jest/globals";
import handleRunFailure from "../../src/conductor/handle-run-failure.mjs";

class NoOpRun extends Error {}
class DockerHubRateLimitError extends Error {
  retryAfterSeconds = 60;
}
class GitHubRateLimitError extends DockerHubRateLimitError {}
class DockerHubUnavailableError extends Error {}

const setup = (error, overrides = {}) => ({
  error,
  NoOpRun,
  DockerHubRateLimitError,
  GitHubRateLimitError,
  DockerHubUnavailableError,
  log: jest.fn(),
  notifyFailure: jest.fn(async () => {}),
  notifyConductor: jest.fn(async () => {}),
  ...overrides,
});

test("routes no-op runs to completed handling", async () => {
  await expect(
    handleRunFailure(setup(Object.assign(new NoOpRun(), { runId: "r1" }))),
  ).resolves.toEqual({
    completedNoOp: true,
  });
});

test("routes rate limits to deferred handling", async () => {
  await expect(handleRunFailure(setup(new DockerHubRateLimitError("limited")))).resolves.toEqual({
    completedNoOp: false,
  });
});

test("routes Docker Hub outages to failure handling", async () => {
  await expect(handleRunFailure(setup(new DockerHubUnavailableError("offline")))).resolves.toEqual({
    completedNoOp: false,
  });
});

test("returns unhandled errors after notification", async () => {
  const error = new Error("failed");
  const input = setup(error);
  await expect(handleRunFailure(input)).resolves.toMatchObject({ unhandled: error });
  const logging = setup(error, {
    notifyFailure: async () => {
      throw new Error("webhook failed");
    },
  });
  await expect(handleRunFailure(logging)).resolves.toMatchObject({ unhandled: error });
  expect(logging.log).toHaveBeenCalledWith("fatal failure notification failed", "webhook failed");
});
