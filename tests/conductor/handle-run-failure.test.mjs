import { test, expect, jest } from "@jest/globals";
import handleRunFailure from "../../src/conductor/handle-run-failure.mjs";

class NoOpRun extends Error {
  constructor() {
    super("no-op");
    this.runId = "r1";
  }
}
class DockerHubRateLimitError extends Error {
  constructor() {
    super("limited");
    this.retryAfterSeconds = 60;
  }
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

test("handles a no-op release run", async () => {
  process.exitCode = 1;
  await expect(handleRunFailure(setup(new NoOpRun()))).resolves.toMatchObject({
    completedNoOp: true,
  });
  expect(process.exitCode).toBe(0);
});

test.each([
  [new DockerHubRateLimitError(), "Docker Hub"],
  [new GitHubRateLimitError(), "GitHub API"],
])("defers for rate limit errors", async (error, service) => {
  const input = setup(error);
  await expect(handleRunFailure(input)).resolves.toMatchObject({ completedNoOp: false });
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ description: expect.stringContaining(service) }),
  );
});

test("reports Docker Hub outages", async () => {
  process.exitCode = 0;
  await handleRunFailure(setup(new DockerHubUnavailableError("offline")));
  expect(process.exitCode).toBe(1);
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
