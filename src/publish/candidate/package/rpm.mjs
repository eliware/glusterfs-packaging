import path from "node:path";

export default async function publishRpmCandidate({
  candidate,
  containerValidationFile,
  copyOptional,
  copyProvenance,
  copyRelease,
  mode,
  releaseTarget,
  rpmDir,
  switchTarget,
  validationFile,
  version,
}) {
  const relative =
    mode === "preview"
      ? path.posix.join("el10/x86_64/previews", candidate)
      : path.posix.join("el10/x86_64", version);
  const target = await copyRelease(rpmDir, relative);
  const selectedValidationFile = validationFile || path.posix.join(rpmDir, "validation.json");
  await copyOptional(selectedValidationFile, path.posix.join(target, "validation.json"));
  await copyOptional(containerValidationFile, path.posix.join(target, "container-validation.json"));
  await copyProvenance(target);
  await switchTarget(releaseTarget(relative), target);
  if (mode === "stable") await switchTarget(releaseTarget("el10/x86_64/stable"), target);
  return selectedValidationFile;
}
