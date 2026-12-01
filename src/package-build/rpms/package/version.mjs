import path from "node:path";

export default async function writeRpmPackageVersion({
  packageVersionOverride,
  rm,
  sourceDir,
  writeFile,
}) {
  const versionFile = path.posix.join(sourceDir, "VERSION");
  if (!packageVersionOverride) {
    await rm(versionFile, { force: true });
    return;
  }
  const stable = /^(\d+\.\d+(?:\.\d+)?)$/.exec(packageVersionOverride);
  const rolling = /^(\d{4}\.\d{2}\.\d{2})-0\.git([0-9a-f]+)$/i.exec(packageVersionOverride);
  const value = stable ? `v${stable[1]}-0\n` : rolling ? `v${rolling[1]}-0-g${rolling[2]}\n` : null;
  if (!value)
    throw new Error(`unsupported RPM package version override: ${packageVersionOverride}`);
  await writeFile(versionFile, value);
}
