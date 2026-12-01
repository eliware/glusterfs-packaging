import path from "node:path";

export default async function publishDebCandidates({
  candidate,
  copyOptional,
  copyProvenance,
  copyRelease,
  debRoot,
  exists,
  mode,
  readdir,
  releaseTarget,
  switchTarget,
  validationFile,
  version,
}) {
  if (!(await exists(debRoot))) return;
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
