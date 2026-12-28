import decodeAuth from "./inline-credentials.mjs";
import parseDockerConfig from "./config/parse.mjs";
import findDockerHubRegistryEntry from "./config/registry.mjs";

export default function parseDockerHubCredentials(contents) {
  const config = parseDockerConfig(contents);
  return { config, credentials: decodeAuth(findDockerHubRegistryEntry(config, "auths")?.auth) };
}
