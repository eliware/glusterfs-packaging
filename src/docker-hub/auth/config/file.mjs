import os from "node:os";
import path from "node:path";
export const DOCKER_HUB_REGISTRIES = [
  "https://index.docker.io/v1/",
  "https://index.docker.io/v1",
  "index.docker.io",
  "registry-1.docker.io",
  "docker.io",
];
export default function dockerConfigFile() {
  const configDirectory = process.env.DOCKER_CONFIG || path.join(os.homedir(), ".docker");
  return path.join(configDirectory, "config.json");
}
