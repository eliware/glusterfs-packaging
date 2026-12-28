import decodeAuth from "./config/auth-value.mjs";
import parseDockerConfig from "./config/parse.mjs";
import findDockerHubRegistryEntry from "./config/credentials-entry.mjs";

export default function parseDockerHubCredentials(contents) {
  const config = parseDockerConfig(contents);
  return { config, credentials: decodeAuth(findDockerHubRegistryEntry(config, "auths")?.auth) };
}
