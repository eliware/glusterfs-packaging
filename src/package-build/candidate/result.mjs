export default function createCandidateResult({
  validation,
  format,
  channel,
  sourceRef,
  sourceCommit,
  version,
  packageVersion,
  candidateDir,
  buildLog,
  targetOs,
  suite,
}) {
  const result = {
    package_format: format,
    channel,
    source_ref: sourceRef,
    source_commit: sourceCommit,
    version,
    package_version: packageVersion,
    candidate_dir: candidateDir,
    build_log: buildLog,
    smoke_stage: "smoke-1",
    validation,
    ...(format === "deb" ? { distribution: targetOs, suite } : {}),
  };
  return result;
}
