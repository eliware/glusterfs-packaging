import path from "node:path";

export default async function verifyLocalImageLabels(config) {
  await config.loggedInteractive("node", [path.join(config.repoRoot, "bin/image-labels.mjs")], {
    env: {
      ...process.env,
      IMAGE: config.image,
      PACKAGE_FORMAT: config.packageFormat,
      VERSION: config.version,
      BASE_IMAGE: config.baseImage,
      BASE_IMAGE_DIGEST: config.baseImageDigest,
      DISTRIBUTION: config.distribution,
      PACKAGING_COMMIT: config.packagingCommit,
      SOURCE_REF: config.sourceRef,
      SOURCE_COMMIT: config.sourceCommit,
      PACKAGE_CANDIDATE: config.packageCandidate,
      PACKAGE_PROVENANCE: config.packageProvenance,
      RPM_REPO_URL: config.rpmRepoUrl,
      RPM_METADATA_SHA256: config.rpmMetadataSha256,
      DEB_REPO_URL: config.debRepoUrl,
      CONTAINER_VALIDATION_FILE: config.validationFile,
      CONTAINER_RUNTIME: config.runtime,
      CONDUCTOR_RUN_ID: config.conductorRunId,
    },
  });
}
