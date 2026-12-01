import { afterEach, expect, jest, test } from "@jest/globals";

const fs = { readFile: jest.fn() };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: readDockerConfigCredentials } =
  await import("../../../../src/docker-hub/auth/config/credentials.mjs");
const originalConfig = process.env.DOCKER_CONFIG;

afterEach(() => {
  fs.readFile.mockReset();
  if (originalConfig === undefined) delete process.env.DOCKER_CONFIG;
  else process.env.DOCKER_CONFIG = originalConfig;
});

test("reads and parses Docker configuration credentials", async () => {
  fs.readFile.mockResolvedValueOnce(
    JSON.stringify({ auths: { "registry-1.docker.io": { auth: "dXNlcjpwYXNz" } } }),
  );
  await expect(readDockerConfigCredentials()).resolves.toEqual({
    config: { auths: { "registry-1.docker.io": { auth: "dXNlcjpwYXNz" } } },
    credentials: { username: "user", password: "pass" },
  });
});

test("returns null when config cannot be read or parsed", async () => {
  fs.readFile.mockRejectedValueOnce(new Error("missing"));
  await expect(readDockerConfigCredentials()).resolves.toBeNull();
  fs.readFile.mockResolvedValueOnce("not-json");
  await expect(readDockerConfigCredentials()).resolves.toBeNull();
});
