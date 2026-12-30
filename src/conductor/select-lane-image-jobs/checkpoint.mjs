import checkpointProof from "./checkpoint-proof.mjs";
export default async function reuseImageCheckpoint(options) {
  const {
    imageCheckpoint,
    checkpoint,
    lane,
    distribution,
    baseKey,
    expectedImage,
    imageInputsMatch,
  } = options;
  const { identityValid, provenanceValid } = await checkpointProof(options);
  const inputsMatch = Boolean(
    imageCheckpoint &&
    identityValid &&
    imageInputsMatch({
      checkpoint: imageCheckpoint,
      lane,
      distribution,
      baseKey,
      packageCandidate:
        checkpoint.package?.candidate_id ||
        checkpoint.package_candidate ||
        `${lane.id}-${lane.version}`,
      provenanceExists: provenanceValid,
      expectedImage,
    }),
  );
  return inputsMatch;
}
