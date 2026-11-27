import { test, expect } from "@jest/globals";
import * as module from "../../../src/docker-hub/quota/errors.mjs";

test("creates rate limit errors with a default retry delay", () => {
  const error = new module.DockerHubRateLimitError("limited");
  expect(error).toMatchObject({
    name: "DockerHubRateLimitError",
    code: "DOCKER_HUB_RATE_LIMIT",
    retryAfterSeconds: 3600,
    message: "limited",
  });
});

test("creates rate limit errors with a supplied retry delay", () => {
  expect(new module.DockerHubRateLimitError("limited", 90).retryAfterSeconds).toBe(90);
});

test("creates unavailable errors with default and supplied retry delays", () => {
  expect(new module.DockerHubUnavailableError("offline")).toMatchObject({
    name: "DockerHubUnavailableError",
    code: "DOCKER_HUB_UNAVAILABLE",
    retryAfterSeconds: 30,
  });
  expect(new module.DockerHubUnavailableError("offline", 5).retryAfterSeconds).toBe(5);
});
