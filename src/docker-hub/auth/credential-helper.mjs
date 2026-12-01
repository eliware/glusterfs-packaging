import { execFileAsync } from "../../lib/values.mjs";

export default async function readCredentialHelper(config, registry) {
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
