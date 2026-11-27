import packageSmoke2Complete from "./complete.mjs";
export default function packageCheckpointInputsMatch(checkpoint, lane) {
  return (
    checkpoint?.status === "published" &&
    checkpoint.source_commit === lane.sourceCommit &&
    typeof checkpoint.candidate_id === "string" &&
    checkpoint.candidate_id.length > 0 &&
    typeof checkpoint.provenance === "string" &&
    checkpoint.provenance.length > 0 &&
    packageSmoke2Complete(checkpoint, lane)
  );
}
