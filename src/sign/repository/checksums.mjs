import path from "node:path";

export default async function writeAndSignRpmChecksums({
  versionDir,
  key,
  passphrase,
  signingEnv,
  list,
  execute,
  executeInteractive,
  write,
}) {
  const rpms = (await list(versionDir)).filter((name) => name.endsWith(".rpm")).sort();
  const sums = (await execute("sha256sum", ["--", ...rpms], { cwd: versionDir, capture: true }))
    .stdout;
  const checksumsFile = path.join(versionDir, "SHA256SUMS");
  await write(checksumsFile, sums);
  await executeInteractive(
    "gpg",
    [
      "--batch",
      "--no-tty",
      "--yes",
      "--pinentry-mode",
      "loopback",
      ...(passphrase ? ["--passphrase-file", passphrase] : []),
      "--armor",
      "--detach-sign",
      "--local-user",
      key,
      checksumsFile,
    ],
    { env: signingEnv },
  );
}
