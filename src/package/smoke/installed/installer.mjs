import isGluster from "../../../conductor/run/package/buildkit/verify/package/name.mjs";
import path from "node:path";

const smokeNames = new Set([
  "glusterfs",
  "glusterfs-cli",
  "glusterfs-client",
  "glusterfs-common",
  "glusterfs-client-xlators",
  "glusterfs-fuse",
  "glusterfs-server",
  "glusterfs-selinux",
  "libgfapi0",
  "libgfchangelog0",
  "libgfrpc0",
  "libgfxdr0",
  "libglusterfs0",
]);

export default async function installSmokePackages({
  format,
  packageDir,
  files,
  run,
  runInteractive,
}) {
  const packages = [];
  if (format !== "rpm") throw new Error("Only RPM candidates are supported");
  const seen = new Set();
  for (const { name: file } of files) {
    if (!file.endsWith(".rpm")) continue;
    if (!/^[\w.+~-]+\.rpm$/.test(file)) throw new Error("Unexpected package path");
    const full = path.join(packageDir, file);
    const identity = (
      await run("rpm", ["-qp", "--qf", "%{NAME}.%{ARCH}", full], { capture: true })
    ).stdout.trim();
    const name = identity.split(".")[0];
    if (!/^[\w-]+\.(x86_64|noarch)$/.test(identity)) throw new Error("Unexpected RPM architecture");
    if (!isGluster(name) || !file.startsWith(name + "-"))
      throw new Error("Unexpected package identity");
    if (file.endsWith(".src.rpm") || !smokeNames.has(name)) continue;
    if (seen.has(name)) throw new Error("Duplicate smoke package");
    seen.add(name);
    packages.push(full);
  }
  const required = [
    "glusterfs",
    "glusterfs-cli",
    "glusterfs-fuse",
    "glusterfs-server",
    "glusterfs-selinux",
  ];
  if (required.some((name) => !seen.has(name))) throw new Error("Missing core smoke packages");
  await runInteractive("rpm", ["-qp", "--requires", ...packages]);
  return packages;
}
