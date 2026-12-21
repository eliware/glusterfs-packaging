export default function readCandidateOptions(argv, env) {
  const mode = argv[2] || "stable";
  const candidate = argv[3];
  const rpmDirArgument = argv[4];
  const rpmDir = rpmDirArgument && rpmDirArgument !== "-" ? rpmDirArgument : "";
  const debRoot = env("DEB_ROOT", "");
  if (!candidate || (!rpmDir && !debRoot))
    throw new Error(
      "usage: publish-candidate.mjs MODE CANDIDATE RPM_DIR|- with DEB_ROOT for DEB-only publication",
    );
  return {
    candidate,
    debRoot,
    digest: env("IMAGE_DIGEST", "unknown"),
    image: env("IMAGE_REFERENCE", "unknown"),
    mode,
    packageFormat: env("PACKAGE_FORMAT", ""),
    distribution: env("PACKAGE_DISTRIBUTION", ""),
    suite: env("PACKAGE_SUITE", ""),
    packageOnly: env("PACKAGE_ONLY", "0") === "1",
    provenanceRoot: env("PROVENANCE_ROOT", ""),
    provenanceUrl: env("PROVENANCE_URL", ""),
    rpmDir,
    rpmOnly: env("RPM_ONLY", "0") === "1",
    version: env("RELEASE_VERSION", "stable"),
    publishRoot: env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"),
  };
}
