import path from "node:path";

async function listDirectory(readdir, directory) {
  try {
    return await readdir(directory);
  } catch (error) {
    if (error.code === "ENOTDIR") return [];
    throw error;
  }
}

export default async function publishDebCandidates({
  candidate,
  copyOptional,
  copyProvenance,
  copyRelease,
  debRoot,
  distribution: expectedDistribution,
  suite: expectedSuite,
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
    if (expectedDistribution && distribution !== expectedDistribution) continue;
    const distributionRoot = path.posix.join(debRoot, distribution);
    if (!(await exists(distributionRoot))) continue;
    for (const suite of await listDirectory(readdir, distributionRoot)) {
      if (expectedSuite && suite !== expectedSuite) continue;
      const suiteRoot = path.posix.join(distributionRoot, suite);
      for (const architecture of await listDirectory(readdir, suiteRoot)) {
        if (architecture !== "amd64") continue;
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
