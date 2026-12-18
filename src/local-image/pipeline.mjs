import createImagePipelineConfig from "./pipeline/config.mjs";
import path from "node:path";
import { default as env } from "../lib/env.mjs";
import { repoRoot } from "../lib/values.mjs";
import { default as run } from "../lib/run.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import { default as tempDir } from "../lib/temp-dir.mjs";
import required from "../local-image/config.mjs";
import { default as buildLocalImage } from "./build-stages/run.mjs";
import smokeTestLocalImage from "../local-image/smoke.mjs";
import { default as publishLocalImage } from "./publish/run.mjs";
import { default as writeLocalImageResult } from "./result/write/result.mjs";
import { default as writePendingImagePublication } from "./result/pending.mjs";

export default async function buildPublishLocalImage(dependencies = {}) {
  const {
    readEnv = env,
    requireValue = required,
    root = repoRoot,
    execute = run,
    executeInteractive = runInteractive,
    tempDirectory = tempDir,
    build = buildLocalImage,
    smoke = smokeTestLocalImage,
    publish = publishLocalImage,
    writeResult = writeLocalImageResult,
    writePending = writePendingImagePublication,
    log = console.log,
  } = dependencies;
  const config = createImagePipelineConfig({
    readEnv,
    requireValue,
    root,
    execute,
    executeInteractive,
    log,
  });
  await build(config);
  const work = await tempDirectory("gluster-image-");
  config.validationFile = path.join(work, "container-validation.json");
  try {
    await smoke(config);
    if (config.publishImage) await writePending(config);
    await publish(config);
    await writeResult(config);
  } finally {
    await execute("rm", ["-rf", "--", work], { capture: true }).catch(() => {});
  }
}
