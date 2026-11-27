import { afterEach, test, expect, jest } from "@jest/globals";

const existsSync = jest.fn(() => true);
jest.unstable_mockModule("node:fs", () => ({ existsSync }));
const { default: dockerAuthFile } = await import("../../../src/docker-hub/auth/file.mjs");
const originalDockerConfig = process.env.DOCKER_CONFIG;

afterEach(() => {
  if (originalDockerConfig === undefined) delete process.env.DOCKER_CONFIG;
  else process.env.DOCKER_CONFIG = originalDockerConfig;
  existsSync.mockReset().mockReturnValue(true);
});

test("returns the existing Docker configuration path", () => {
  process.env.DOCKER_CONFIG = "/docker-config";
  expect(dockerAuthFile()).toMatch(/[\\/]docker-config[\\/]config\.json$/);
  expect(existsSync).toHaveBeenCalled();
});

test("returns null when the Docker configuration file is absent", () => {
  existsSync.mockReturnValue(false);
  expect(dockerAuthFile()).toBeNull();
});
