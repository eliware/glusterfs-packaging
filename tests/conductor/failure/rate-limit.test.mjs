import { afterEach, test, expect, jest } from "@jest/globals";
import handleRateLimit from "../../../src/conductor/failure/rate-limit.mjs";

afterEach(() => {
  process.exitCode = 0;
});

class DockerHubRateLimitError extends Error {
  retryAfterSeconds = 60;
}
class GitHubRateLimitError extends DockerHubRateLimitError {}

test.each([
  [new DockerHubRateLimitError("limited"), "Docker Hub"],
  [new GitHubRateLimitError("limited"), "GitHub API"],
])("defers for %s", async (error, service) => {
  const notifyConductor = jest.fn(async () => {});
  await expect(
    handleRateLimit({ error, GitHubRateLimitError, log: jest.fn(), notifyConductor }),
  ).resolves.toEqual({ completedNoOp: false });
  expect(notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ description: expect.stringContaining(service) }),
  );
});
