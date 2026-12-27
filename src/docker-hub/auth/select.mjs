export default async function selectDockerHubCredentials({
  readEnvironmentCredentials,
  readDockerConfigCredentials,
  readCredentialHelper,
  registries,
}) {
  const environmentCredentials = readEnvironmentCredentials();
  if (environmentCredentials) return environmentCredentials;
  const parsed = await readDockerConfigCredentials();
  if (!parsed) return null;
  if (parsed.credentials) return parsed.credentials;
  for (const registry of registries) {
    const credential = await readCredentialHelper(parsed.config, registry);
    if (credential) return credential;
  }
  return null;
}
