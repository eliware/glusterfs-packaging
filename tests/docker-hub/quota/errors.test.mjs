import { expect, test } from "@jest/globals";
import {
  DockerHubRateLimitError,
  DockerHubUnavailableError,
} from "../../../src/docker-hub/quota/errors.mjs";

test("creates rate limit errors with a default retry delay", () => {
  const error = new DockerHubRateLimitError("limited");
  expect(error).toMatchObject({
    name: "DockerHubRateLimitError",
    code: "DOCKER_HUB_RATE_LIMIT",
    retryAfterSeconds: 3600,
    message: "limited",
  });
});

test("creates rate limit errors with a supplied retry delay", () => {
  expect(new DockerHubRateLimitError("limited", 90).retryAfterSeconds).toBe(90);
});

test("creates unavailable errors with default and supplied retry delays", () => {
  expect(new DockerHubUnavailableError("offline")).toMatchObject({
    name: "DockerHubUnavailableError",
    code: "DOCKER_HUB_UNAVAILABLE",
    retryAfterSeconds: 30,
  });
  expect(new DockerHubUnavailableError("offline", 5).retryAfterSeconds).toBe(5);
});
