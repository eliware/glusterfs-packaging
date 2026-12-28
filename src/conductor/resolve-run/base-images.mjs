export default async function resolveRunBaseImages({
  env,
  log,
  defaultBaseImages,
  assertFloatingBaseImageReferences,
  checkDockerHubPreflight,
  resolveBaseImageDigests,
  run,
  retryUpstream,
  dockerAuthFile,
  isDockerHubReference,
}) {
  const baseImages = JSON.parse(
    env("CONDUCTOR_BASE_IMAGES_JSON", JSON.stringify(defaultBaseImages)),
  );
  assertFloatingBaseImageReferences(baseImages);
  const packageNodeRuntimeImage = env(
    "CONDUCTOR_NODE_RUNTIME_IMAGE",
    "ghcr.io/eliware/centos10-node26:latest",
  );
  const packageBuildImages = { ...baseImages, packageNodeRuntime: packageNodeRuntimeImage };
  assertFloatingBaseImageReferences({ packageNodeRuntime: packageNodeRuntimeImage });
  const dockerHubQuota = await checkDockerHubPreflight(Object.values(packageBuildImages), log);
  if (dockerHubQuota.checked)
    log("Docker Hub quota", `${dockerHubQuota.remaining}/${dockerHubQuota.limit} remaining`);
  const baseImageDigests = await resolveBaseImageDigests(packageBuildImages, {
    run,
    retryUpstream,
    dockerAuthFile,
    isDockerHubReference,
  });
  return {
    baseImages,
    baseImageDigests,
    packageNodeRuntimeImage,
    packageNodeRuntimeDigest: baseImageDigests.packageNodeRuntime,
  };
}
