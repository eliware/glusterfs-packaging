import path from "node:path";

export default async function signRpmRepositoryArtifacts({
  versionDir,
  key,
  passphrase,
  signingEnv,
  list,
  execute,
  executeInteractive,
  write,
}) {
  const rpmFiles = (await list(versionDir)).filter((name) => name.endsWith(".rpm"));
  if (!rpmFiles.some((name) => /^glusterfs-selinux-.*\.noarch\.rpm$/.test(name)))
    throw new Error(`missing installable glusterfs-selinux RPM in ${versionDir}`);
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
  for (const file of rpmFiles) {
    const result = await execute("rpm", ["--checksig", "--verbose", file], {
      cwd: versionDir,
      capture: true,
    });
    const verification = `${result.stdout}\n${result.stderr}`;
    if (!/Signature.*:\s+OK/.test(verification))
      throw new Error(`RPM signature missing or invalid: ${file}`);
  }
  await executeInteractive("createrepo_c", ["--update", versionDir]);
  const rpms = (await list(versionDir)).filter((name) => name.endsWith(".rpm")).sort();
  const sums = (await execute("sha256sum", ["--", ...rpms], { cwd: versionDir, capture: true }))
    .stdout;
  await write(path.join(versionDir, "SHA256SUMS"), sums);
  for (const file of ["repodata/repomd.xml", "SHA256SUMS"])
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
        path.join(versionDir, file),
      ],
      { env: signingEnv },
    );
}
