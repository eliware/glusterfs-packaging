import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import imageBuildArgs from "./args.mjs";
export default async function buildLocalImage(config) {
  await mkdir(path.dirname(config.buildLog), { recursive: true });
  await writeFile(config.buildLog, "");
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
  config.log(
    `[local-image] building ${config.image} from ${config.baseImage}@${config.baseImageDigest}`,
  );
  await config.loggedRun(config.runtime, [...imageBuildArgs(config), config.repoRoot]);
}
