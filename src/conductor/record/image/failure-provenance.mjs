export default async function recordImageFailureProvenance({
  lane,
  distribution,
  publishedCandidate,
  error,
  writeImageFailureProvenance,
  log,
}) {
  try {
    return await writeImageFailureProvenance(lane, distribution, publishedCandidate, error);
  } catch (provenanceError) {
    log(`${lane.id}: failure provenance failed`, provenanceError.message);
    return "";
  }
}
