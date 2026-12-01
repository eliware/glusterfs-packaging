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
  const dockerHubQuota = await checkDockerHubPreflight(Object.values(baseImages), log);
  if (dockerHubQuota.checked)
    log("Docker Hub quota", `${dockerHubQuota.remaining}/${dockerHubQuota.limit} remaining`);
  const baseImageDigests = await resolveBaseImageDigests(baseImages, {
    run,
    retryUpstream,
    dockerAuthFile,
    isDockerHubReference,
  });
  return { baseImages, baseImageDigests };
}
