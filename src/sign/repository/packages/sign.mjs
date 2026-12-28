import path from "node:path";

export default async function signRpmPackages({
  rpmFiles,
  versionDir,
  key,
  passphrase,
  signingEnv,
  executeInteractive,
}) {
  for (const file of rpmFiles) {
    const args = ["--addsign", "--key-id", key];
    args.unshift(
      "--define",
      `_gpg_sign_cmd_extra_args --batch --no-tty --pinentry-mode loopback${passphrase ? ` --passphrase-file ${passphrase}` : ""}`,
    );
    await executeInteractive("rpmsign", args.concat(path.join(versionDir, file)), {
      env: signingEnv,
      suppress: [/^warning: Could not set GPG_TTY to stdin: Inappropriate ioctl for device$/i],
    });
  }
}
