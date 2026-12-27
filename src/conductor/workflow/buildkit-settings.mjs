export default async function readBuildkitSettings(environment, read) {
  const endpoint = environment.BUILDKIT_HOST;
  if (!endpoint) throw new Error("BUILDKIT_HOST is required");
  const normalizedEndpoint = endpoint.includes("://") ? endpoint : `tcp://${endpoint}`;
  let url;
  try {
    url = new URL(normalizedEndpoint);
  } catch {
    throw new Error("BUILDKIT_HOST must be a remote TCP endpoint");
  }
  if (url.protocol !== "tcp:" || !url.hostname || !url.port)
    throw new Error("BUILDKIT_HOST must be a remote TCP endpoint");
  const tls = [];
  for (const [variable, option] of [
    ["BUILDKIT_TLS_CA", "cacert"],
    ["BUILDKIT_TLS_CERT", "cert"],
    ["BUILDKIT_TLS_KEY", "key"],
  ]) {
    const file = environment[variable];
    if (!file) throw new Error(`${variable} is required`);
    if (file.includes(",") || /[\r\n]/.test(file))
      throw new Error(`${variable} must not contain commas or new lines`);
    try {
      await read(file);
    } catch (error) {
      throw new Error(`${variable} must point to a readable file`, { cause: error });
    }
    tls.push(`${option}=${file}`);
  }
  return { endpoint: normalizedEndpoint, tls };
}
