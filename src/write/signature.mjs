export default async function signFile({ file, key, passphrase, environment, executeInteractive }) {
  const signingEnv = { ...environment };
  delete signingEnv.GPG_TTY;
  await executeInteractive(
    "gpg",
    [
      "--batch",
      "--yes",
      "--no-tty",
      "--armor",
      "--detach-sign",
      "--local-user",
      key,
      ...(passphrase
        ? ["--pinentry-mode", "loopback", "--passphrase-file", passphrase]
        : ["--pinentry-mode", "loopback"]),
      "--output",
      `${file}.asc`,
      file,
    ],
    { env: signingEnv },
  );
}
