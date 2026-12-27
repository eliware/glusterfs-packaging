import decodeAuth from "./inline-credentials.mjs";
import { DOCKER_HUB_REGISTRIES } from "./config/file.mjs";
import parseDockerConfig from "./config/parse.mjs";

function registryEntry(config, property) {
  for (const registry of DOCKER_HUB_REGISTRIES)
    if (config[property]?.[registry]) return config[property][registry];
  return undefined;
}

export default function parseDockerHubCredentials(contents) {
  const config = parseDockerConfig(contents);
  return { config, credentials: decodeAuth(registryEntry(config, "auths")?.auth) };
}
