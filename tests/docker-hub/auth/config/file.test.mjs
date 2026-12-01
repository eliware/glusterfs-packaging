import { afterEach, test, expect } from "@jest/globals";
import path from "node:path";
import dockerConfigFile, {
  DOCKER_HUB_REGISTRIES,
} from "../../../../src/docker-hub/auth/config/file.mjs";

const originalDockerConfig = process.env.DOCKER_CONFIG;

afterEach(() => {
  if (originalDockerConfig === undefined) delete process.env.DOCKER_CONFIG;
  else process.env.DOCKER_CONFIG = originalDockerConfig;
});

test("returns all supported Docker Hub registry names", () => {
  expect(DOCKER_HUB_REGISTRIES).toEqual([
    "https://index.docker.io/v1/",
    "https://index.docker.io/v1",
    "index.docker.io",
    "registry-1.docker.io",
    "docker.io",
  ]);
});

test("uses the Docker configuration override when present", () => {
  process.env.DOCKER_CONFIG = "/docker-config";
  expect(dockerConfigFile()).toBe(path.join("/docker-config", "config.json"));
});

test("uses the home Docker directory when no override exists", () => {
  delete process.env.DOCKER_CONFIG;
  expect(dockerConfigFile()).toMatch(/[\\/]\.docker[\\/]config\.json$/);
});
