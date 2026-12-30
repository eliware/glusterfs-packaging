import createLifecycleImageStage from "./image-stage.mjs";
const { getCandidateDigest, getExpectedImageLabels, stageCandidateImage } =
  createLifecycleImageStage();
export default async function prepare({
  smokeStage,
  environment,
  stage,
  image,
  repoDir,
  requestId,
  candidateDir,
  make,
  copy,
}) {
  const expectedLabels = getExpectedImageLabels(smokeStage, environment);
  const staged = await stageCandidateImage({
    stage,
    image,
    repoDir,
    requestId,
    environment,
    expectedLabels,
  });
  const pinned = typeof staged === "string" ? staged : staged.reference;
  const actualLabels = typeof staged === "string" ? undefined : staged.labels;
  await make(candidateDir, { recursive: true });
  if (repoDir) await copy(repoDir, candidateDir, { recursive: true });
  const candidateDigest = await getCandidateDigest({
    repoDir,
    candidateDir,
    pinned,
    stage: smokeStage,
  });
  return { pinned, actualLabels, expectedLabels, candidateDigest };
}
