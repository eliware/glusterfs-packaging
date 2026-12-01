import path from "node:path";

export default async function signRpmRepositoryMetadata({
  versionDir,
  key,
  passphrase,
  signingEnv,
  executeInteractive,
}) {
  await executeInteractive("createrepo_c", ["--update", versionDir]);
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
      path.join(versionDir, "repodata/repomd.xml"),
    ],
    { env: signingEnv },
  );
}
