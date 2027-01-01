import verifySmoke from "./smoke.mjs";
export default function packageCheckpointInputsMatch(checkpoint, lane) {
  try {
    verifySmoke(lane, checkpoint.build, checkpoint.validation);
  } catch {
    return false;
  }
  return (
    checkpoint?.status === "published" &&
    checkpoint.source_commit === lane.sourceCommit &&
    checkpoint.builder_image === lane.builderImage &&
    typeof checkpoint.candidate_id === "string" &&
    checkpoint.candidate_id.length > 0 &&
    typeof checkpoint.provenance === "string" &&
    checkpoint.provenance.length > 0
  );
}
