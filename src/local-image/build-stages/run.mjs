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
  const args = [...imageBuildArgs(config), config.repoRoot];
  if (process.env.KUBERNETES_SERVICE_HOST) {
    const builder = process.env.BUILDX_BUILDER;
    if (!builder) throw new Error("Set BUILDX_BUILDER for remote image builds.");
    args.splice(0, 1, "buildx", "build", "--builder", builder, "--load");
  }
  await config.loggedRun(config.runtime, args);
}
