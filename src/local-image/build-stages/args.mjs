import required from "../config.mjs";
export default function imageBuildArgs(config) {
  const args = [
    "build",
    "--build-context",
    `package-repository=${required("PACKAGE_REPOSITORY_ROOT", config.packageRepositoryRoot)}`,
    "--build-context",
    `repository-key=${required("PACKAGE_SIGNING_KEY_ROOT", config.packageSigningKeyRoot)}`,
    "--file",
    config.dockerfile,
    "--tag",
    config.image,
    "--build-arg",
    `BASE_IMAGE=${config.baseImage}`,
    "--build-arg",
    `BASE_IMAGE_RESOLVED=${config.baseImage}@${config.baseImageDigest}`,
    "--build-arg",
    `BASE_IMAGE_DIGEST=${config.baseImageDigest}`,
    "--build-arg",
    `DISTRIBUTION=${config.distribution}`,
    "--build-arg",
    `PACKAGING_COMMIT=${config.packagingCommit}`,
    "--build-arg",
    `SOURCE_REF=${config.sourceRef}`,
    "--build-arg",
    `SOURCE_COMMIT=${config.sourceCommit}`,
    "--build-arg",
    `PACKAGE_CANDIDATE=${config.packageCandidate}`,
    "--build-arg",
    `PACKAGE_PROVENANCE=${config.packageProvenance}`,
  ];
  if (config.packageFormat === "rpm")
    args.push(
      "--build-arg",
      `RELEASE_VERSION=${config.version}`,
      "--build-arg",
      `RPM_REPO_URL=${required("RPM_REPO_URL", config.rpmRepoUrl)}`,
      "--build-arg",
      `RPM_METADATA_SHA256=${required("RPM_METADATA_SHA256", config.rpmMetadataSha256)}`,
    );
  else if (config.packageFormat === "deb")
    args.push(
      "--build-arg",
      `GLUSTER_VERSION=${config.version}`,
      "--build-arg",
      `DEB_REPO_URL=${required("DEB_REPO_URL", config.debRepoUrl)}`,
    );
  else throw new Error(`unsupported package format: ${config.packageFormat}`);
  return args;
}
