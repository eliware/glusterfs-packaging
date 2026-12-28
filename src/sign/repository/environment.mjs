export default function createRepositorySigningEnvironment({ readEnv, environment }) {
  const key = readEnv("RPM_SIGNING_KEY");
  if (!key) throw new Error("set RPM_SIGNING_KEY to the signing key name or fingerprint");
  const passphrase = readEnv("RPM_SIGNING_PASSPHRASE_FILE");
  const signingEnv = { ...environment };
  delete signingEnv.GPG_TTY;
  return { key, passphrase, signingEnv };
}
