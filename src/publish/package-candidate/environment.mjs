export default function publicationEnvironment({
  environment,
  readEnv,
  mode,
  candidate,
  candidateRoot,
  result,
  packageFormat,
  validationFile,
  hasRpm,
  hasDeb,
  debRoot,
}) {
  const publishedCandidate = mode === "preview" ? candidate : "stable";
  const provenanceUrl =
    packageFormat === "rpm"
      ? `/el10/x86_64/${mode === "preview" ? `previews/${publishedCandidate}` : "stable"}/provenance.json`
      : `/${result.distribution}/${result.suite}/amd64/${mode === "preview" ? `previews/${publishedCandidate}` : "stable"}/provenance.json`;
  return {
    ...environment,
    RELEASE_VERSION: result.version || readEnv("RELEASE_VERSION", "stable"),
    VALIDATION_FILE: validationFile,
    DEB_ROOT: hasDeb ? debRoot : "",
    PACKAGE_ONLY: "1",
    RPM_ONLY: hasRpm ? "1" : "0",
    PACKAGE_FORMAT: packageFormat,
    PACKAGE_DISTRIBUTION: result.distribution || "centos-stream",
    PACKAGE_SUITE: result.suite || "",
    PACKAGE_VERSION: result.package_version || result.version || "stable",
    SOURCE_REF: result.source_ref || "unknown",
    SOURCE_COMMIT: result.source_commit || "unknown",
    PROVENANCE_ROOT: candidateRoot,
    PROVENANCE_URL: provenanceUrl,
  };
}
