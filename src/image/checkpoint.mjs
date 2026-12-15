import assertValidationRecord from "../validation-schema/assert-record.mjs";

export default function isImageCheckpointValid({
  checkpoint,
  lane,
  distribution,
  baseImage,
  baseImageDigest,
  packageCandidate,
  provenanceExists,
  expectedImage,
  force = false,
}) {
  if (force || !checkpoint || checkpoint.status !== "published") return false;
  if (baseImage.includes("@") || !/^sha256:[a-f0-9]{64}$/i.test(baseImageDigest)) return false;
  const result = checkpoint.result;
  try {
    assertValidationRecord(result?.container_validation, {
      coreField: "container_core",
      label: "Smoke-3",
    });
  } catch {
    return false;
  }
  return Boolean(
    checkpoint.source_commit === lane.sourceCommit &&
    checkpoint.package_candidate === packageCandidate &&
    checkpoint.base_image === baseImage &&
    checkpoint.base_image_digest === baseImageDigest &&
    checkpoint.distribution === distribution &&
    checkpoint.provenance &&
    provenanceExists &&
    expectedImage &&
    result?.image === expectedImage &&
    /^sha256:[a-f0-9]{64}$/i.test(result.digest) &&
    result.base_image === baseImage &&
    result.base_image_digest === baseImageDigest &&
    result.distribution === distribution,
  );
}
