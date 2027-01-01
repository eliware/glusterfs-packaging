export default function publicationEnvironment({
  environment,
  readEnv,
  mode,
  candidate,
  candidateRoot,
  result,
  packageFormat,
  validationFile,
}) {
  const publishedCandidate = mode === "preview" ? candidate : "stable";
  const provenanceUrl = `/el10/x86_64/${mode === "preview" ? `previews/${publishedCandidate}` : "stable"}/provenance.json`;
  return {
    ...environment,
    RELEASE_VERSION: result.version || readEnv("RELEASE_VERSION", "stable"),
    VALIDATION_FILE: validationFile,
    PACKAGE_ONLY: "1",
    PACKAGE_FORMAT: packageFormat,
    PACKAGE_DISTRIBUTION: result.distribution || "epel10",
    PACKAGE_VERSION: result.package_version || result.version || "stable",
    SOURCE_REF: result.source_ref || "unknown",
    SOURCE_COMMIT: result.source_commit || "unknown",
    PROVENANCE_ROOT: candidateRoot,
    PROVENANCE_URL: provenanceUrl,
  };
}
