import packageSmoke2Complete from "./complete.mjs";
import assertValidationRecord from "../../validation-schema/assert-record.mjs";
export default function packageCheckpointInputsMatch(checkpoint, lane) {
  try {
    assertValidationRecord(checkpoint?.smoke1, { coreField: "package_core", label: "Smoke-1" });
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
    checkpoint.provenance.length > 0 &&
    packageSmoke2Complete(checkpoint, lane)
  );
}
