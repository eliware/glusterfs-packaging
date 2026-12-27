import { DOCKER_HUB_REGISTRIES } from "./config/file.mjs";
import readEnvironmentCredentials from "./environment.mjs";
import readDockerConfigCredentials from "./config/credentials.mjs";
import readCredentialHelper from "./credential-helper.mjs";
import selectDockerHubCredentials from "./select.mjs";
export default async function readDockerHubCredentials() {
  return selectDockerHubCredentials({
    readEnvironmentCredentials,
    readDockerConfigCredentials,
    readCredentialHelper,
    registries: DOCKER_HUB_REGISTRIES,
  });
}
