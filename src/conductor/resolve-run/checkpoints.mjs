export default function createCheckpointMatchers({
  force,
  packageCheckpointInputsMatch,
  isImageCheckpointValid,
  baseImages,
  baseImageDigests,
}) {
  return {
    packageInputsMatch: (checkpoint, lane) =>
      !force && packageCheckpointInputsMatch(checkpoint, lane),
    imageInputsMatch: ({
      checkpoint,
      lane,
      distribution,
      baseKey,
      provenanceExists,
      packageCandidate,
    }) =>
      isImageCheckpointValid({
        checkpoint,
        lane,
        distribution,
        baseImage: baseImages[baseKey],
        baseImageDigest: baseImageDigests[baseKey],
        packageCandidate:
          packageCandidate || checkpoint?.package_candidate || `${lane.id}-${lane.version}`,
        provenanceExists,
        force,
      }),
  };
}
