import checkFailedRequest from "./select-lane-image-jobs/failed-request.mjs";
import recoverPendingImagePublication from "./select-lane-image-jobs/pending-publication.mjs";
import reuseImageCheckpoint from "./select-lane-image-jobs/checkpoint.mjs";

export default async function selectLaneImageJobs({
  lane,
  runId,
  packagingCommit,
  checkpoint,
  targets,
  imageInputsMatch,
  env,
  exists,
  run,
  readFile,
  repoRoot,
  log,
}) {
  const images = [];
  const imageJobs = [];
  for (const [distribution, baseKey, repositoryName] of targets) {
    const imageCheckpoint = checkpoint.images?.[distribution];
    const expectedImage = `ghcr.io/eliware/${repositoryName}:${lane.version}`;
    if (imageCheckpoint?.pending_publication) {
      const recovered = await recoverPendingImagePublication({
        pendingPublication: imageCheckpoint.pending_publication,
        expectedImage,
        runId,
        lane,
        distribution,
        packagingCommit,
        env,
        run,
        readFile,
      });
      imageJobs.push({
        distribution,
        baseKey,
        repositoryName,
        ...recovered,
      });
      log(`${lane.id}: image publication reconciled`, distribution);
      continue;
    }
    await checkFailedRequest({ imageCheckpoint, lane, distribution, env, exists, readFile });
    const inputsMatch = await reuseImageCheckpoint({
      imageCheckpoint,
      checkpoint,
      lane,
      runId,
      packagingCommit,
      distribution,
      baseKey,
      expectedImage,
      imageInputsMatch,
      env,
      exists,
      run,
      readFile,
      repoRoot,
    });
    if (inputsMatch) {
      images.push(imageCheckpoint.result);
      log(`${lane.id}: image skipped`, `${distribution} checkpoint valid`);
      continue;
    }
    imageJobs.push({ distribution, baseKey, repositoryName });
  }
  return { images, imageJobs };
}
