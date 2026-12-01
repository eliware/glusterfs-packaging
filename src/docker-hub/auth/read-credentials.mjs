import { readFile } from "node:fs/promises";
import { execFileAsync } from "../../lib/values.mjs";
import dockerConfigFile, { DOCKER_HUB_REGISTRIES } from "./config-file.mjs";
import parseDockerHubCredentials from "./credentials.mjs";
async function readCredentialHelper(config, registry) {
  const helper = config.credHelpers?.[registry] || config.credsStore;
  if (!helper) return null;
  try {
    const { stdout } = await execFileAsync(`docker-credential-${helper}`, ["get"], {
      input: `${JSON.stringify({ ServerURL: registry })}\n`,
      maxBuffer: 1024 * 1024,
    });
    const credential = JSON.parse(stdout);
    if (!credential.Username || !credential.Secret) return null;
    return { username: credential.Username, password: credential.Secret };
  } catch {
    return null;
  }
}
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
