import { DOCKER_HUB_REGISTRIES } from "./file.mjs";

export default function findDockerHubRegistryEntry(config, property) {
  for (const registry of DOCKER_HUB_REGISTRIES)
    if (config[property]?.[registry]) return config[property][registry];
  return undefined;
}
