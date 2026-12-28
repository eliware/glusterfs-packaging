import signRpmPackages from "./packages/sign.mjs";
import verifyRpmPackages from "./packages/verify.mjs";

export default async function signAndVerifyRpmPackages({
  versionDir,
  key,
  passphrase,
  signingEnv,
  list,
  execute,
  executeInteractive,
}) {
  const rpmFiles = (await list(versionDir)).filter((name) => name.endsWith(".rpm"));
  if (!rpmFiles.some((name) => /^glusterfs-selinux-.*\.noarch\.rpm$/.test(name)))
    throw new Error(`missing installable glusterfs-selinux RPM in ${versionDir}`);
  await signRpmPackages({ rpmFiles, versionDir, key, passphrase, signingEnv, executeInteractive });
  await verifyRpmPackages({ rpmFiles, versionDir, execute });
}
