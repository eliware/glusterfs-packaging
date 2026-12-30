import path from "node:path";
import createImageBuildEnvironment from "./local-image-build/environment.mjs";
import runBuildKitImage from "./image/buildkit.mjs";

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
  smokeIdentity,
  createRequestId,
  reserveBuildWorker,
  createImageBuildContext,
  runBuildctl,
  signBuildProof,
  verifyBuildProof,
  openFile,
  exists,
  rm,
  readFile,
  writeFile,
  verifyAuthority,
  signal,
  buildRemoteImage = runBuildKitImage,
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
  const kubernetes = Boolean(env("KUBERNETES_SERVICE_HOST", ""));

  await status.update({
    state: "queued",
    percent: 0,
    eta: "pending",
    log: "0/0",
    log_file: imageBuildLog,
  });
  log(`${lane.id}: image build starting`, `${distribution} ${image}`);
  try {
    await mkdir(path.dirname(imageBuildLog), { recursive: true });
    await withLocalStageLock("image-build", async () => {
      await status.update({
        state: "in_progress",
        percent: 50,
        eta: "running",
        log: "0/0",
        log_file: imageBuildLog,
      });
      const smokeEnvironment = createImageBuildEnvironment({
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
      });
      if (kubernetes) {
        await buildRemoteImage({
          lane,
          distribution,
          fields,
          repoRoot,
          runId,
          workspaceRoot,
          imageResultFile,
          imageBuildLog,
          smokeEnvironment,
          createRequestId,
          reserveBuildWorker,
          createImageBuildContext,
          runBuildctl,
          signBuildProof,
          verifyBuildProof,
          openFile,
          run,
          mkdir,
          exists,
          rm,
          readFile,
          writeFile,
          skipPublication,
          verifyAuthority,
          signal,
        });
      } else {
        await run("node", [path.join(repoRoot, "bin/build-publish-image-local.mjs")], {
          capture: true,
          env: smokeEnvironment,
        });
      }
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
