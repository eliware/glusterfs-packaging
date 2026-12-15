import path from "node:path";

export default async function runLocalImageBuild({
  lane,
  distribution,
  image,
  baseKey,
  fields,
  workspaceRoot,
  runId,
  repoRoot,
  baseImages,
  baseImageDigests,
  skipPublication,
  env,
  localStatus,
  mkdir,
  log,
  withLocalStageLock,
  run,
}) {
  const imageResultFile = path.join(workspaceRoot, runId, lane.id, `image-${distribution}.json`);
  const imageBuildLog = path.join(
    workspaceRoot,
    runId,
    lane.id,
    "logs",
    `image-${distribution}.log`,
  );
  const status = localStatus(
    `${lane.id}-image-${distribution}`,
    `${lane.id} image ${distribution}`,
    "image-build",
  );
  await mkdir(path.dirname(imageResultFile), { recursive: true });
  await status.update({
    state: "queued",
    percent: 0,
    eta: "pending",
    log: "0/0",
    log_file: imageBuildLog,
  });
  log(`${lane.id}: local image build starting`, `${distribution} ${image}`);
  try {
    await withLocalStageLock("image-build", async () => {
      await status.update({
        state: "in_progress",
        percent: 50,
        eta: "running",
        log: "0/0",
        log_file: imageBuildLog,
      });
      await run("node", [path.join(repoRoot, "bin/build-publish-image-local.mjs")], {
        capture: true,
        env: {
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
        },
      });
    });
    await status.update({ state: "success", percent: 100, eta: "complete", log: "1/1" });
  } catch (error) {
    await status.update({
      state: "failure",
      percent: 100,
      eta: "failed",
      log: "0/1",
      error: error.message,
    });
    error.image_build_log = imageBuildLog;
    error.distribution = distribution;
    error.base_key = baseKey;
    throw error;
  }
  return { imageResultFile, imageBuildLog };
}
