import { readFile } from "node:fs/promises";
import dockerConfigFile, { DOCKER_HUB_REGISTRIES } from "./config-file.mjs";
import parseDockerHubCredentials from "./credentials.mjs";
import readCredentialHelper from "./credential-helper.mjs";
export default async function readDockerHubCredentials() {
  if (process.env.DOCKERHUB_USERNAME && process.env.DOCKERHUB_TOKEN)
    return { username: process.env.DOCKERHUB_USERNAME, password: process.env.DOCKERHUB_TOKEN };
  let parsed;
  try {
    parsed = parseDockerHubCredentials(await readFile(dockerConfigFile(), "utf8"));
  } catch {
    return null;
  }
  if (parsed.credentials) return parsed.credentials;
  for (const registry of DOCKER_HUB_REGISTRIES) {
    const credential = await readCredentialHelper(parsed.config, registry);
    if (credential) return credential;
  }
  return null;
}
