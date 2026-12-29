import validateCompletedLaneImage from "./image-proof.mjs";

export default async function completeLaneImage({
  lane,
  distribution,
  runId,
  imageResultFile,
  recoveredImageResult,
  recoveryIdentity,
  fields,
  skipPublication,
  readFile,
  assertValidationRecord,
  markPublicationVerified,
  writeImageProvenance,
  recordImage,
  baseKey,
  rm,
}) {
  const imageResult = recoveredImageResult || JSON.parse(await readFile(imageResultFile, "utf8"));
  if (!imageResult.container_validation)
    throw new Error(`${lane.id}/${distribution}: no container validation result was returned`);
  const expectedFields = [
    ["image", fields.image_tag],
    ["source_commit", lane.sourceCommit],
    ["packaging_commit", fields.packaging_commit],
    ["distribution", distribution],
    ["package_candidate", fields.package_candidate],
    ["base_image", fields.base_image],
    ["base_image_digest", fields.base_image_digest],
  ];
  for (const [field, expected] of expectedFields)
    if (imageResult[field] !== expected)
      throw new Error(`${lane.id}/${distribution}: image result ${field} does not match the lane`);
  if (!/^sha256:[a-f0-9]{64}$/.test(imageResult.digest || ""))
    throw new Error(`${lane.id}/${distribution}: image result has an invalid immutable digest`);
  if (!skipPublication) {
    imageResult.container_validation = validateCompletedLaneImage({
      imageResult,
      lane,
      distribution,
      runId,
      packagingCommit: fields.packaging_commit,
      recoveryIdentity,
      recovered: Boolean(recoveredImageResult),
    });
  }
  assertValidationRecord(imageResult.container_validation, {
    coreField: "container_core",
    label: `${lane.id}/${distribution} image`,
  });
  if (!skipPublication)
    imageResult.container_validation = markPublicationVerified(
      imageResult.container_validation,
      "published package metadata and image inputs verified",
    );
  const provenance = skipPublication
    ? ""
    : await writeImageProvenance(lane, imageResult, distribution, fields.package_provenance);
  if (!skipPublication)
    await recordImage(imageResult, distribution, provenance, baseKey, fields.package_provenance);
  if (!skipPublication && imageResult.build?.provider === "buildkit") {
    await rm(imageResult.image_export_file, { force: true });
    await rm(imageResult.build_proof_dir, { recursive: true, force: true });
    await rm(imageResult.build_log, { force: true });
  }
  return {
    distribution,
    imageResult: { ...imageResult, provenance },
    imageCheckpoint: {
      status: skipPublication ? "not-published" : "published",
      source_commit: lane.sourceCommit,
      package_candidate: fields.package_candidate,
      base_image: imageResult.base_image,
      base_image_digest: imageResult.base_image_digest,
      distribution,
      provenance,
      result: imageResult,
    },
  };
}
