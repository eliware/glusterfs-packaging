import runSelectedLaneImages from "./images/build-selected.mjs";
import readPackagingCommit from "../../write/package/commit.mjs";
import authority from "./images/authority.mjs";
export default async function runLaneImages(input) {
  const {
    lane,
    checkpoint,
    packageCheckpoint,
    packageRecord,
    skipPublication,
    env,
    packageRepositoryUrl,
    packageCandidateForPublication,
    publishedRepositoryPath,
    exists,
    run,
    log,
    prepareLaneImagePublication,
    selectLaneImageJobs,
    imageTargetsForLane,
    imageInputsMatch,
    baseImages,
    baseImageDigests,
    enqueuePublication,
    repoRoot,
    runId,
    runInteractive,
    tempDir,
    validationFile,
    createLaneImageRecorder,
    readFile,
    recordLaneImageResults,
    notifyConductor,
  } = input;
  const { verify, protect } = authority(input);
  await verify();
  const recordImage = createLaneImageRecorder({
    baseImages,
    baseImageDigests,
    enqueuePublication,
    lane,
    pathRoot: env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"),
    repoRoot,
    runId,
    runInteractive: protect(runInteractive),
    tempDir,
    validationFile,
  });
  const publication = await prepareLaneImagePublication({
    lane,
    packageCheckpoint,
    packageRecord,
    skipPublication,
    env,
    packageRepositoryUrl,
    packageCandidateForPublication,
    publishedRepositoryPath,
    exists,
    run,
    log,
  });
  const packagingCommit = await readPackagingCommit({ repoRoot, run });
  const selected = await selectLaneImageJobs({
    lane,
    runId,
    packagingCommit,
    checkpoint,
    targets: imageTargetsForLane(lane),
    imageInputsMatch,
    env,
    exists,
    run,
    readFile,
    repoRoot,
    log,
  });
  const imageResults = await runSelectedLaneImages({
    ...input,
    selected,
    publication,
    verifyAuthority: verify,
    runLocalImageBuild: protect(input.runLocalImageBuild),
    completeLaneImage: protect(input.completeLaneImage),
    signBuildProof: protect(input.signBuildProof),
    writeFile: protect(input.writeFile),
    writeImageProvenance: protect(input.writeImageProvenance),
    recordImage: protect(recordImage),
  });
  await verify();
  const lost = imageResults.find((result) => result.reason?.workerAuthorityLost);
  if (lost) throw lost.reason;
  const state = await recordLaneImageResults({
    skipPublication,
    lane,
    imageResults,
    imageJobs: selected.imageJobs,
    checkpoint,
    images: selected.images,
    imageFailures: [],
    publishedCandidate: publication.publishedCandidate,
    baseImages,
    baseImageDigests,
    writeImageFailureProvenance: protect(input.writeImageFailureProvenance),
    saveStageCheckpoint: protect(input.saveStageCheckpoint),
    log,
    notifyConductor,
  });
  return { ...state, imagesChanged: imageResults.length > 0 };
}
