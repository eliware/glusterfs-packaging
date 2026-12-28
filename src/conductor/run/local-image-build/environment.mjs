import path from "node:path";
import expectedImageLabels from "../../image/expected-labels.mjs";

export default function createImageBuildEnvironment({
  lane,
  distribution,
  image,
  baseKey,
  fields,
  repoRoot,
  runId,
  baseImages,
  baseImageDigests,
  skipPublication,
  env,
  imageResultFile,
  imageBuildLog,
  smokeIdentity,
}) {
  return {
    ...process.env,
    IMAGE: image,
    IMAGE_ALIASES: lane.channel === "stable" ? lane.version : "",
    IMAGE_RESULT: imageResultFile,
    IMAGE_BUILD_LOG: imageBuildLog,
    DOCKERFILE:
      distribution === "oracle"
        ? path.join(repoRoot, "containers/oracle10-gluster.Dockerfile")
        : lane.format === "deb"
          ? path.join(repoRoot, "containers/debian12-gluster.Dockerfile")
          : path.join(repoRoot, "containers/centos10-gluster.Dockerfile"),
    PACKAGE_FORMAT: lane.format,
    DISTRIBUTION: distribution,
    IMAGE_DISTRIBUTION: distribution,
    VERSION: lane.version,
    BASE_IMAGE: baseImages[baseKey],
    BASE_IMAGE_DIGEST: baseImageDigests[baseKey],
    PACKAGING_COMMIT: fields.packaging_commit,
    SOURCE_REF: lane.sourceRef,
    SOURCE_COMMIT: lane.sourceCommit,
    PACKAGE_CANDIDATE: fields.package_candidate,
    PACKAGE_PROVENANCE: fields.package_provenance,
    PACKAGE_REPOSITORY_ROOT: fields.package_repository_root || "",
    PACKAGE_SIGNING_KEY_ROOT: fields.package_signing_key_root || "",
    RPM_REPO_URL: fields.rpm_repo_url || "",
    RPM_METADATA_SHA256: fields.rpm_metadata_sha256 || "",
    DEB_REPO_URL: fields.deb_repo_url || "",
    CONTAINER_RUNTIME: env("CONTAINER_RUNTIME", "docker"),
    PUBLISH_IMAGE: skipPublication ? "0" : "1",
    CONDUCTOR_RUN_ID: runId,
    CONDUCTOR_SMOKE_REQUEST_ID: smokeIdentity.requestId,
    CONDUCTOR_SMOKE_ATTEMPT: String(smokeIdentity.attempt),
    CONDUCTOR_SMOKE_STAGE: "smoke-3",
    CONDUCTOR_SMOKE_LANE: lane.id,
    CONDUCTOR_SMOKE_DISTRIBUTION: distribution,
    CONDUCTOR_SOURCE_REVISION: lane.sourceCommit,
    CONDUCTOR_SMOKE_EXPECTED_LABELS: JSON.stringify(
      expectedImageLabels({ lane, distribution, fields }),
    ),
  };
}
