import path from "node:path";

const smokeNames = new Set([
  "glusterfs",
  "glusterfs-cli",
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
  readdir,
  run,
  runInteractive,
}) {
  let packages = (await readdir(packageDir))
    .filter((file) => file.endsWith(format === "rpm" ? ".rpm" : ".deb"))
    .map((file) => path.join(packageDir, file));
  if (!packages.length)
    throw new Error(`no ${format.toUpperCase()} packages found in ${packageDir}`);
  if (format === "rpm") {
    packages = [];
    for (const file of (await readdir(packageDir))
      .filter((name) => name.endsWith(".rpm") && !name.endsWith(".src.rpm"))
      .map((name) => path.join(packageDir, name))) {
      const identity = (
        await run("rpm", ["-qp", "--qf", "%{NAME}.%{ARCH}", file], { capture: true })
      ).stdout.trim();
      const [name, architecture] = identity.split(".");
      if (architecture !== "src" && smokeNames.has(name)) packages.push(file);
    }
    if (!packages.length) throw new Error("no core RPM packages found for the package smoke test");
    await runInteractive("dnf", ["-y", "install", "--setopt=install_weak_deps=False", ...packages]);
    await runInteractive("rpm", [
      "-q",
      "glusterfs",
      "glusterfs-cli",
      "glusterfs-fuse",
      "glusterfs-server",
      "glusterfs-selinux",
    ]);
  } else {
    await runInteractive("apt-get", ["update"]);
    await runInteractive("apt-get", ["install", "--yes", "--no-install-recommends", ...packages]);
    await runInteractive("dpkg-query", [
      "-W",
      "glusterfs-server",
      "glusterfs-client",
      "glusterfs-cli",
    ]);
  }
  return packages;
}
