import decodeAuth from "./inline-credentials.mjs";
import { DOCKER_HUB_REGISTRIES } from "./config/file.mjs";

function registryEntry(config, property) {
  for (const registry of DOCKER_HUB_REGISTRIES)
    if (config[property]?.[registry]) return config[property][registry];
  return undefined;
}

export default function parseDockerHubCredentials(contents) {
  const config = JSON.parse(contents);
  return { config, credentials: decodeAuth(registryEntry(config, "auths")?.auth) };
}
