import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import imageBuildArgs from "./args.mjs";
import verifyBaseImage from "./base-image.mjs";
export default async function buildLocalImage(config) {
  await mkdir(path.dirname(config.buildLog), { recursive: true });
  await writeFile(config.buildLog, "");
  await verifyBaseImage(config);
  config.log(
    `[local-image] building ${config.image} from ${config.baseImage}@${config.baseImageDigest}`,
  );
  await config.loggedRun(config.runtime, [...imageBuildArgs(config), config.repoRoot]);
}
