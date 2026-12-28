export default async function verifyBaseImage(config) {
  if (config.baseImage.includes("@"))
    throw new Error(`base image must use a moving tag without a digest pin: ${config.baseImage}`);
  config.log(`[local-image] pulling current base image ${config.baseImage}`);
  await config.loggedRun(config.runtime, ["pull", config.baseImage]);
  const inspected = await config.run(
    config.runtime,
    ["image", "inspect", "--format", "{{json .RepoDigests}}", config.baseImage],
    { capture: true },
  );
  const digests = JSON.parse(inspected.stdout);
  if (
    !Array.isArray(digests) ||
    !digests.some((value) => value.endsWith(`@${config.baseImageDigest}`))
  )
    throw new Error(`base image digest changed for ${config.baseImage}`);
}
