export default function packageCandidateForPublication(lane, packageCheckpoint, packageRecord) {
  return (
    packageCheckpoint?.candidate_id || packageRecord?.candidate_id || `${lane.id}-${lane.version}`
  );
}
