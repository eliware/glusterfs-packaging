import path from "node:path";

export default async function signAptRelease({
  releaseFile,
  suite,
  repository,
  readEnv,
  execute,
  environment = process.env,
}) {
  const key = readEnv("APT_SIGNING_KEY", readEnv("RPM_SIGNING_KEY", ""));
  if (!key) return;
  const passphrase = readEnv(
    "APT_SIGNING_PASSPHRASE_FILE",
    readEnv("RPM_SIGNING_PASSPHRASE_FILE", ""),
  );
  const extra = passphrase
    ? ["--no-tty", "--pinentry-mode", "loopback", "--passphrase-file", passphrase]
    : ["--no-tty", "--pinentry-mode", "loopback"];
  const signingEnv = { ...environment };
  delete signingEnv.GPG_TTY;
  const location = (name) => path.join(repository, "dists", suite, name);
  await execute(
    "gpg",
    [
      "--batch",
      "--yes",
      ...extra,
      "--clearsign",
      "--local-user",
      key,
      "--output",
      location("InRelease"),
      releaseFile,
    ],
    { env: signingEnv },
  );
  await execute(
    "gpg",
    [
      "--batch",
      "--yes",
      ...extra,
      "--armor",
      "--detach-sign",
      "--local-user",
      key,
      "--output",
      location("Release.gpg"),
      releaseFile,
    ],
    { env: signingEnv },
  );
}
