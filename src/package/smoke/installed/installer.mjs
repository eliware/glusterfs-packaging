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
  const rpm = format === "rpm";
  const seen = new Set();
  for (const { name: file } of files) {
    if (!/\.(rpm|deb)$/.test(file)) continue;
    if (!(rpm ? /^[\w.+~-]+\.rpm$/ : /^(?:pool\/main\/g\/glusterfs\/)?[\w.+~-]+\.deb$/).test(file))
      throw new Error("Unexpected package path");
    const full = path.join(packageDir, file);
    const args = rpm ? ["-qp", "--qf", "%{NAME}.%{ARCH}", full] : ["-f", full, "Package"];
    const identity = (await run(rpm ? "rpm" : "dpkg-deb", args, { capture: true })).stdout.trim();
    const name = rpm ? identity.split(".")[0] : identity;
    if (rpm && !/^[\w-]+\.(x86_64|noarch)$/.test(identity))
      throw new Error("Unexpected RPM architecture");
    if (!isGluster(name) || !path.basename(file).startsWith(name + (rpm ? "-" : "_")))
      throw new Error("Unexpected package identity");
    if (file.endsWith(".src.rpm") || !smokeNames.has(name)) continue;
    if (seen.has(name)) throw new Error("Duplicate smoke package");
    seen.add(name);
    packages.push(full);
  }
  const required = rpm
    ? ["glusterfs", "glusterfs-cli", "glusterfs-fuse", "glusterfs-server", "glusterfs-selinux"]
    : ["glusterfs-server", "glusterfs-client", "glusterfs-cli"];
  if (required.some((name) => !seen.has(name))) throw new Error("Missing core smoke packages");
  if (rpm) {
    await runInteractive("dnf", [
      "-y",
      "--disablerepo=*",
      "--setopt=install_weak_deps=False",
      "install",
      ...packages,
    ]);
    await runInteractive("rpm", ["-q", ...required]);
  } else {
    await runInteractive("dpkg", ["--install", ...packages]);
    await runInteractive("dpkg-query", ["-W", ...required]);
  }
  return packages;
}
