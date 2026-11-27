import path from "node:path";

export default async function publishCandidatePackages({
  candidate,
  containerValidationFile,
  copyOptional,
  copyProvenance,
  copyRelease,
  debRoot,
  env,
  exists,
  mode,
  readdir,
  releaseTarget,
  rpmDir,
  switchTarget,
  version,
}) {
  let validationFile = env("VALIDATION_FILE", "");
  if (rpmDir) {
    const relative =
      mode === "preview"
        ? path.posix.join("el10/x86_64/previews", candidate)
        : path.posix.join("el10/x86_64", version);
    const target = await copyRelease(rpmDir, relative);
    if (!validationFile) validationFile = path.posix.join(rpmDir, "validation.json");
    await copyOptional(validationFile, path.posix.join(target, "validation.json"));
    await copyOptional(
      containerValidationFile,
      path.posix.join(target, "container-validation.json"),
    );
    await copyProvenance(target);
    await switchTarget(releaseTarget(relative), target);
    if (mode === "stable") await switchTarget(releaseTarget("el10/x86_64/stable"), target);
  }
  if (debRoot && (await exists(debRoot))) {
    for (const distribution of await readdir(debRoot)) {
      const distributionRoot = path.posix.join(debRoot, distribution);
      if (!(await exists(distributionRoot))) continue;
      for (const suite of await readdir(distributionRoot)) {
        const suiteRoot = path.posix.join(distributionRoot, suite);
        for (const architecture of await readdir(suiteRoot)) {
          const source = path.posix.join(suiteRoot, architecture, version);
          if (!(await exists(source))) continue;
          const relative = path.posix.join(
            distribution,
            suite,
            architecture,
            mode === "preview" ? "previews" : "",
            mode === "preview" ? candidate : version,
          );
          const target = await copyRelease(source, relative);
          await copyOptional(validationFile, path.posix.join(target, "validation.json"));
          await copyProvenance(target);
          await switchTarget(releaseTarget(relative), target);
          if (mode === "stable")
            await switchTarget(
              releaseTarget(path.posix.join(distribution, suite, architecture, "stable")),
              target,
            );
        }
      }
    }
  }
  return validationFile;
}
