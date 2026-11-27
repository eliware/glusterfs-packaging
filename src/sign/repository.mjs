import path from "node:path";
import { cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { env, repoRoot, run, runInteractive } from "../lib.mjs";

export default async function signRepository(
  versionDir = process.argv[2] || path.join(repoRoot, "artifacts/el10/x86_64/stable"),
  stableDir = process.argv[3] || path.join(repoRoot, "artifacts/el10/x86_64/stable"),
  dependencies = {},
) {
  const {
    readEnv = env,
    list = readdir,
    copy = cp,
    createDirectory = mkdir,
    removePath = rm,
    write = writeFile,
    execute = run,
    executeInteractive = runInteractive,
    root = repoRoot,
    environment = process.env,
    log = console.log,
  } = dependencies;
  const key = readEnv("RPM_SIGNING_KEY");
  if (!key) throw new Error("set RPM_SIGNING_KEY to the signing key name or fingerprint");
  const passphrase = readEnv("RPM_SIGNING_PASSPHRASE_FILE");
  const signingEnv = { ...environment };
  delete signingEnv.GPG_TTY;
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
  for (const directory of [versionDir]) {
    await executeInteractive("createrepo_c", ["--update", directory]);
    const rpms = (await list(directory)).filter((name) => name.endsWith(".rpm")).sort();
    const sums = (await execute("sha256sum", ["--", ...rpms], { cwd: directory, capture: true }))
      .stdout;
    await write(path.join(directory, "SHA256SUMS"), sums);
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
          path.join(directory, file),
        ],
        { env: signingEnv },
      );
  }
  await removePath(stableDir, { recursive: true, force: true });
  await createDirectory(stableDir, { recursive: true });
  await copy(versionDir, stableDir, { recursive: true });
  await createDirectory(path.join(root, "artifacts/keys"), { recursive: true });
  const exported = (
    await execute("gpg", ["--armor", "--export", key], { capture: true, env: signingEnv })
  ).stdout;
  await write(path.join(root, "artifacts/keys/RPM-GPG-KEY-ELIWARE-GLUSTER"), exported);
  log(`Signed repositories with ${key}`);
}
