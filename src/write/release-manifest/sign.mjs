import signFile from "../signature.mjs";

export default async function signReleaseManifest({
  manifestFile,
  readEnv,
  environment,
  executeInteractive,
  warn,
}) {
  const key = readEnv(
    "RELEASE_MANIFEST_SIGNING_KEY",
    readEnv("RPM_SIGNING_KEY", readEnv("APT_SIGNING_KEY")),
  );
  if (!key) {
    if (readEnv("RELEASE_MANIFEST_ALLOW_UNSIGNED", "0") !== "1")
      throw new Error("set RELEASE_MANIFEST_SIGNING_KEY, RPM_SIGNING_KEY, or APT_SIGNING_KEY");
    warn("Writing an explicitly unsigned seed manifest");
    return;
  }
  const passphrase = readEnv(
    "RELEASE_MANIFEST_PASSPHRASE_FILE",
    readEnv("RPM_SIGNING_PASSPHRASE_FILE", readEnv("APT_SIGNING_PASSPHRASE_FILE")),
  );
  await signFile({ file: manifestFile, key, passphrase, environment, executeInteractive });
  return true;
}
