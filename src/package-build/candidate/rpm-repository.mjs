export default async function createRpmRepository({
  readdir,
  packageDir,
  runInteractive,
  run,
  writeFile,
  path,
  buildLog,
}) {
  const rpmFiles = (await readdir(packageDir)).filter((file) => file.endsWith(".rpm")).sort();
  if (!rpmFiles.length) throw new Error(`no RPM packages were built in ${packageDir}`);
  await runInteractive("createrepo_c", ["--update", packageDir], { logFile: buildLog });
  const sums = await run("sha256sum", rpmFiles, { cwd: packageDir, capture: true });
  await writeFile(path.join(packageDir, "SHA256SUMS"), sums.stdout);
}
