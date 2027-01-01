import path from "node:path";

export default async function publishCandidateGeneration({
  options,
  generation,
  publishRoot,
  repoRoot,
  env,
  runInteractive,
  publishPackages,
  publishPackage,
  removeExpiredPreviewGenerations,
  switchTarget,
  copyRelease,
  copyOptional,
  copyProvenance,
  writeGenerationRecord,
  writeActiveGeneration,
}) {
  const { candidate, mode, packageFormat, provenanceUrl, rpmDir, rpmOnly, version } = options;
  const validationFile = await publishPackages({
    candidate,
    copyOptional,
    copyProvenance,
    copyRelease,
    env,
    mode,
    releaseTarget: options.releaseTarget,
    rpmDir,
    switchTarget,
    version,
  });
  if (mode === "preview") await removeExpiredPreviewGenerations();
  await publishPackage({
    candidate,
    generation,
    mode,
    packageFormat,
    provenanceUrl,
    publishRoot,
    repoRoot,
    runInteractive,
    validationFile: env("VALIDATION_FILE", ""),
    version,
    env,
  });
  await copyOptional(
    path.join(rpmDir, "RPM-GPG-KEY-ELIWARE-GLUSTER"),
    path.join(publishRoot, "keys/RPM-GPG-KEY-ELIWARE-GLUSTER"),
  );
  await writeGenerationRecord();
  await writeActiveGeneration({
    metadataPath: path.join(publishRoot, "metadata/active-generation.json"),
    generation,
  });
  return { validationFile, candidate, mode, rpmOnly, generation };
}
