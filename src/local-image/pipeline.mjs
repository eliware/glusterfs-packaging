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
  const outputFile = requireValue("IMAGE_RESULT", readEnv("IMAGE_RESULT"));
  const config = {
    image: requireValue("IMAGE", readEnv("IMAGE")),
    packageFormat: requireValue("PACKAGE_FORMAT", readEnv("PACKAGE_FORMAT")),
    distribution: requireValue("DISTRIBUTION", readEnv("DISTRIBUTION")),
    dockerfile: requireValue("DOCKERFILE", readEnv("DOCKERFILE")),
    baseImage: requireValue("BASE_IMAGE", readEnv("BASE_IMAGE")),
    baseImageDigest: requireValue("BASE_IMAGE_DIGEST", readEnv("BASE_IMAGE_DIGEST")),
    version: requireValue("VERSION", readEnv("VERSION")),
    packagingCommit: requireValue("PACKAGING_COMMIT", readEnv("PACKAGING_COMMIT")),
    sourceRef: requireValue("SOURCE_REF", readEnv("SOURCE_REF")),
    sourceCommit: requireValue("SOURCE_COMMIT", readEnv("SOURCE_COMMIT")),
    packageCandidate: requireValue("PACKAGE_CANDIDATE", readEnv("PACKAGE_CANDIDATE")),
    packageProvenance: requireValue("PACKAGE_PROVENANCE", readEnv("PACKAGE_PROVENANCE")),
    packageRepositoryRoot: requireValue(
      "PACKAGE_REPOSITORY_ROOT",
      readEnv("PACKAGE_REPOSITORY_ROOT"),
    ),
    packageSigningKeyRoot: requireValue(
      "PACKAGE_SIGNING_KEY_ROOT",
      readEnv("PACKAGE_SIGNING_KEY_ROOT"),
    ),
    outputFile,
    buildLog: readEnv("IMAGE_BUILD_LOG", path.join(path.dirname(outputFile), "image-build.log")),
    runtime: readEnv("CONTAINER_RUNTIME", "docker"),
    conductorRunId: requireValue("CONDUCTOR_RUN_ID", readEnv("CONDUCTOR_RUN_ID")),
    aliases: readEnv("IMAGE_ALIASES")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
    publishImage: readEnv("PUBLISH_IMAGE", "1") === "1",
    repoRoot: root,
    rpmRepoUrl: readEnv("RPM_REPO_URL"),
    rpmMetadataSha256: readEnv("RPM_METADATA_SHA256"),
    debRepoUrl: readEnv("DEB_REPO_URL"),
    publicationStateFile: readEnv("IMAGE_PUBLICATION_STATE", `${outputFile}.pending`),
    run: execute,
  };
  config.log = log;
  config.loggedRun = (command, args, options = {}) =>
    execute(command, args, {
      ...options,
      stream: true,
      logFile: config.buildLog,
      silent: true,
      captureStream: false,
    });
  config.loggedInteractive = (command, args, options = {}) =>
    executeInteractive(command, args, {
      ...options,
      logFile: config.buildLog,
      silent: true,
    });
  config.publishScript = path.join(root, "bin/publish-image.mjs");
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
