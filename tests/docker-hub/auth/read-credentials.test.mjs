import { afterEach, expect, jest, test } from "@jest/globals";

const readEnvironmentCredentials = jest.fn(() => null);
const readDockerConfigCredentials = jest.fn(async () => null);
const readCredentialHelper = jest.fn(async () => null);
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
const { default: readCredentials } =
  await import("../../../src/docker-hub/auth/read-credentials.mjs");

afterEach(() => {
  readEnvironmentCredentials.mockReset().mockReturnValue(null);
  readDockerConfigCredentials.mockReset().mockResolvedValue(null);
  readCredentialHelper.mockReset().mockResolvedValue(null);
});

test("selects environment credentials before reading Docker configuration", async () => {
  readEnvironmentCredentials.mockReturnValueOnce({ username: "environment-user", password: "env" });
  await expect(readCredentials()).resolves.toEqual({
    username: "environment-user",
    password: "env",
  });
  expect(readDockerConfigCredentials).not.toHaveBeenCalled();
  expect(readCredentialHelper).not.toHaveBeenCalled();
});

test("selects parsed Docker configuration credentials before helpers", async () => {
  readDockerConfigCredentials.mockResolvedValueOnce({
    config: { credsStore: "desktop" },
    credentials: { username: "config-user", password: "config" },
  });
  await expect(readCredentials()).resolves.toEqual({ username: "config-user", password: "config" });
  expect(readCredentialHelper).not.toHaveBeenCalled();
});

test("returns null when Docker configuration cannot provide a source", async () => {
  readDockerConfigCredentials.mockResolvedValueOnce(null);
  await expect(readCredentials()).resolves.toBeNull();
  expect(readCredentialHelper).not.toHaveBeenCalled();
});

test("checks configured registry helpers in order", async () => {
  readDockerConfigCredentials.mockResolvedValueOnce({
    config: { credsStore: "desktop" },
    credentials: null,
  });
  readCredentialHelper
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ username: "helper-user", password: "helper" });
  await expect(readCredentials()).resolves.toEqual({ username: "helper-user", password: "helper" });
  expect(readCredentialHelper.mock.calls).toEqual([
    [{ credsStore: "desktop" }, "registry-one"],
    [{ credsStore: "desktop" }, "registry-two"],
  ]);
});

test("returns null when no credential source has a value", async () => {
  readDockerConfigCredentials.mockResolvedValueOnce({ config: {}, credentials: null });
  await expect(readCredentials()).resolves.toBeNull();
  expect(readCredentialHelper).toHaveBeenCalledTimes(2);
});
