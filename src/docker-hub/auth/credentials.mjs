import { DOCKER_HUB_REGISTRIES } from "./config-file.mjs";

function registryEntry(config, property) {
  for (const registry of DOCKER_HUB_REGISTRIES)
    if (config[property]?.[registry]) return config[property][registry];
  return undefined;
}

function decodeAuth(value) {
  if (!value) return null;
  const decoded = Buffer.from(value, "base64").toString("utf8");
  const separator = decoded.indexOf(":");
  if (separator < 1) return null;
  return { username: decoded.slice(0, separator), password: decoded.slice(separator + 1) };
}

export default function parseDockerHubCredentials(contents) {
  const config = JSON.parse(contents);
  return { config, credentials: decodeAuth(registryEntry(config, "auths")?.auth) };
}
