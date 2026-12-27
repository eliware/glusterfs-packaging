import { afterEach, expect, test } from "@jest/globals";
import readDockerHubEnvironmentCredentials from "../../../src/docker-hub/auth/environment.mjs";

const originalUsername = process.env.DOCKERHUB_USERNAME;
const originalToken = process.env.DOCKERHUB_TOKEN;

afterEach(() => {
  if (originalUsername === undefined) delete process.env.DOCKERHUB_USERNAME;
  else process.env.DOCKERHUB_USERNAME = originalUsername;
  if (originalToken === undefined) delete process.env.DOCKERHUB_TOKEN;
  else process.env.DOCKERHUB_TOKEN = originalToken;
});

test("reads a complete environment credential pair", () => {
  expect(
    readDockerHubEnvironmentCredentials({
      DOCKERHUB_USERNAME: "release-bot",
      DOCKERHUB_TOKEN: "secret",
    }),
  ).toEqual({ username: "release-bot", password: "secret" });
});

test.each([
  { DOCKERHUB_USERNAME: "release-bot" },
  { DOCKERHUB_TOKEN: "secret" },
  { DOCKERHUB_USERNAME: "", DOCKERHUB_TOKEN: "secret" },
])("returns null for incomplete environment values: %j", (environment) => {
  expect(readDockerHubEnvironmentCredentials(environment)).toBeNull();
});

test("reads process environment values by default", () => {
  process.env.DOCKERHUB_USERNAME = "release-bot";
  process.env.DOCKERHUB_TOKEN = "secret";
  expect(readDockerHubEnvironmentCredentials()).toEqual({
    username: "release-bot",
    password: "secret",
  });
});
