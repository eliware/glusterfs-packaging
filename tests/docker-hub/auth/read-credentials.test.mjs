import { expect, jest, test } from "@jest/globals";

const readEnvironmentCredentials = jest.fn();
const readDockerConfigCredentials = jest.fn();
const readCredentialHelper = jest.fn();
const selectDockerHubCredentials = jest.fn(async () => ({ username: "user", password: "pass" }));
jest.unstable_mockModule("../../../src/docker-hub/auth/environment.mjs", () => ({
  default: readEnvironmentCredentials,
}));
jest.unstable_mockModule("../../../src/docker-hub/auth/config/credentials.mjs", () => ({
  default: readDockerConfigCredentials,
}));
jest.unstable_mockModule("../../../src/docker-hub/auth/credential-helper.mjs", () => ({
  default: readCredentialHelper,
}));
jest.unstable_mockModule("../../../src/docker-hub/auth/config/file.mjs", () => ({
  DOCKER_HUB_REGISTRIES: ["registry-one", "registry-two"],
}));
jest.unstable_mockModule("../../../src/docker-hub/auth/select.mjs", () => ({
  default: selectDockerHubCredentials,
}));
const { default: readCredentials } =
  await import("../../../src/docker-hub/auth/read-credentials.mjs");

test("coordinates credential sources through the selection helper", async () => {
  await expect(readCredentials()).resolves.toEqual({ username: "user", password: "pass" });
  expect(selectDockerHubCredentials).toHaveBeenCalledWith({
    readEnvironmentCredentials,
    readDockerConfigCredentials,
    readCredentialHelper,
    registries: ["registry-one", "registry-two"],
  });
});
