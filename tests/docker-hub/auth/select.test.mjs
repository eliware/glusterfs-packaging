import { expect, jest, test } from "@jest/globals";
import selectDockerHubCredentials from "../../../src/docker-hub/auth/select.mjs";

const registryValues = ["registry-one", "registry-two"];

test("prefers environment credentials", async () => {
  const readDockerConfigCredentials = jest.fn(async () => null);
  await expect(
    selectDockerHubCredentials({
      readEnvironmentCredentials: () => ({ username: "environment", password: "secret" }),
      readDockerConfigCredentials,
      readCredentialHelper: jest.fn(),
      registries: registryValues,
    }),
  ).resolves.toEqual({ username: "environment", password: "secret" });
  expect(readDockerConfigCredentials).not.toHaveBeenCalled();
});

test("prefers parsed Docker config credentials", async () => {
  const credentials = { username: "config", password: "secret" };
  const readCredentialHelper = jest.fn();
  await expect(
    selectDockerHubCredentials({
      readEnvironmentCredentials: () => null,
      readDockerConfigCredentials: async () => ({ config: {}, credentials }),
      readCredentialHelper,
      registries: registryValues,
    }),
  ).resolves.toBe(credentials);
  expect(readCredentialHelper).not.toHaveBeenCalled();
});

test("checks configured helpers in order and returns no credentials when sources are empty", async () => {
  const readCredentialHelper = jest
    .fn()
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ username: "helper", password: "secret" });
  const selection = {
    readEnvironmentCredentials: () => null,
    readDockerConfigCredentials: async () => ({
      config: { credsStore: "desktop" },
      credentials: null,
    }),
    readCredentialHelper,
    registries: registryValues,
  };
  await expect(selectDockerHubCredentials(selection)).resolves.toEqual({
    username: "helper",
    password: "secret",
  });
  expect(readCredentialHelper.mock.calls).toEqual([
    [{ credsStore: "desktop" }, "registry-one"],
    [{ credsStore: "desktop" }, "registry-two"],
  ]);
  await expect(
    selectDockerHubCredentials({
      ...selection,
      readDockerConfigCredentials: async () => null,
    }),
  ).resolves.toBeNull();
  await expect(
    selectDockerHubCredentials({
      readEnvironmentCredentials: () => null,
      readDockerConfigCredentials: async () => ({ config: {}, credentials: null }),
      readCredentialHelper: async () => null,
      registries: registryValues,
    }),
  ).resolves.toBeNull();
});
