import signFile from "../signature.mjs";

export default async function signProvenance({
  readEnv,
  environment,
  executeInteractive,
  provenanceFile,
  warn,
}) {
  const key = readEnv(
    "PROVENANCE_SIGNING_KEY",
    readEnv("RELEASE_MANIFEST_SIGNING_KEY", readEnv("RPM_SIGNING_KEY", readEnv("APT_SIGNING_KEY"))),
  );
  if (!key) {
    if (readEnv("PROVENANCE_ALLOW_UNSIGNED", "0") !== "1")
      throw new Error("set PROVENANCE_SIGNING_KEY or explicitly allow unsigned provenance");
    warn("Writing explicitly unsigned provenance");
    return;
  }
  const passphrase = readEnv(
    "PROVENANCE_PASSPHRASE_FILE",
    readEnv(
      "RELEASE_MANIFEST_PASSPHRASE_FILE",
      readEnv("RPM_SIGNING_PASSPHRASE_FILE", readEnv("APT_SIGNING_PASSPHRASE_FILE")),
    ),
  );
  await signFile({ file: provenanceFile, key, passphrase, environment, executeInteractive });
}
