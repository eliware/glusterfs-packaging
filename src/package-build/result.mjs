export default function createDebPackageBuildResult({
  channel,
  distribution,
  suite,
  sourceRef,
  sourceCommit,
  version,
  packageVersion,
  candidateDir,
  buildLog,
  validation,
}) {
  return {
    package_format: "deb",
    channel,
    distribution,
    suite,
    source_ref: sourceRef,
    source_commit: sourceCommit,
    version,
    package_version: packageVersion,
    candidate_dir: candidateDir,
    build_log: buildLog,
    smoke_stage: "smoke-1",
    validation,
  };
}
