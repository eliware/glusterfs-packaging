import path from "node:path";

export default async function publishCandidateGeneration({
  options,
  generation,
  containerValidationFile,
  publishRoot,
  repoRoot,
  env,
  exists,
  readdir,
  runInteractive,
  publishPackages,
  publishFull,
  publishPackage,
  removeExpiredPreviewGenerations,
  removeMisplacedDebPreview,
  switchTarget,
  copyRelease,
  copyOptional,
  copyProvenance,
  writeGenerationRecord,
  writeActiveGeneration,
}) {
  const {
    candidate,
    debRoot,
    digest,
    image,
    mode,
    packageFormat,
    distribution,
    suite,
    packageOnly,
    provenanceUrl,
    rpmDir,
    rpmOnly,
    version,
  } = options;
  const validationFile = await publishPackages({
    candidate,
    containerValidationFile,
    copyOptional,
    copyProvenance,
    copyRelease,
    debRoot,
    distribution,
    suite,
    env,
    exists,
    mode,
    readdir,
    releaseTarget: options.releaseTarget,
    rpmDir,
    switchTarget,
    version,
  });
  if (mode === "preview") await removeExpiredPreviewGenerations();
  if (!rpmOnly && !packageOnly)
    await publishFull({
      candidate,
      containerValidationFile,
      digest,
      generation,
      image,
      mode,
      provenanceUrl,
      publishRoot,
      repoRoot,
      removeMisplacedDebPreview,
      runInteractive,
      validationFile,
      version,
      env,
    });
  if (packageOnly)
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
    path.join(repoRoot, "artifacts/keys/RPM-GPG-KEY-ELIWARE-GLUSTER"),
    path.join(publishRoot, "keys/RPM-GPG-KEY-ELIWARE-GLUSTER"),
  );
  await writeGenerationRecord();
  await writeActiveGeneration({
    metadataPath: path.join(publishRoot, "metadata/active-generation.json"),
    generation,
  });
  return { validationFile, candidate, mode, rpmOnly, generation };
}
