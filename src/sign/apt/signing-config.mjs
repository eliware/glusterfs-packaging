export default function aptSigningConfig({ readEnv, environment = process.env }) {
  const key = readEnv("APT_SIGNING_KEY", readEnv("RPM_SIGNING_KEY", ""));
  if (!key) return null;
  const passphrase = readEnv(
    "APT_SIGNING_PASSPHRASE_FILE",
    readEnv("RPM_SIGNING_PASSPHRASE_FILE", ""),
  );
  const extra = passphrase
    ? ["--no-tty", "--pinentry-mode", "loopback", "--passphrase-file", passphrase]
    : ["--no-tty", "--pinentry-mode", "loopback"];
  const signingEnv = { ...environment };
  delete signingEnv.GPG_TTY;
  return { key, extra, environment: signingEnv };
}
