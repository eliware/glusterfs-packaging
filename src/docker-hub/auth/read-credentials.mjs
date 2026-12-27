import { DOCKER_HUB_REGISTRIES } from "./config/file.mjs";
import readEnvironmentCredentials from "./environment.mjs";
import readDockerConfigCredentials from "./config/credentials.mjs";
import readCredentialHelper from "./credential-helper.mjs";
export default async function readDockerHubCredentials() {
  const environmentCredentials = readEnvironmentCredentials();
  if (environmentCredentials) return environmentCredentials;
  const parsed = await readDockerConfigCredentials();
  if (!parsed) return null;
  if (parsed.credentials) return parsed.credentials;
  for (const registry of DOCKER_HUB_REGISTRIES) {
    const credential = await readCredentialHelper(parsed.config, registry);
    if (credential) return credential;
  }
  return null;
}
