import publishRpmCandidate from "./rpm.mjs";
import publishDebCandidates from "./deb.mjs";

export default async function publishCandidatePackages({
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
  releaseTarget,
  rpmDir,
  switchTarget,
  version,
}) {
  let validationFile = env("VALIDATION_FILE", "");
  if (rpmDir) {
    validationFile = await publishRpmCandidate({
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
    });
  }
  if (debRoot)
    await publishDebCandidates({
      candidate,
      copyOptional,
      copyProvenance,
      copyRelease,
      debRoot,
      distribution,
      suite,
      exists,
      mode,
      readdir,
      releaseTarget,
      switchTarget,
      validationFile,
      version,
    });
  return validationFile;
}
