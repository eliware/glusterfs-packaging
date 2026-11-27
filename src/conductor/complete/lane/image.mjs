export default async function completeLaneImage({
  lane,
  distribution,
  imageResultFile,
  packageProvenanceUrl,
  publishedCandidate,
  skipPublication,
  readFile,
  assertValidationRecord,
  markPublicationVerified,
  writeImageProvenance,
  recordImage,
  baseKey,
}) {
  const imageResult = JSON.parse(await readFile(imageResultFile, "utf8"));
  if (!imageResult.container_validation)
    throw new Error(`${lane.id}/${distribution}: no container validation result was returned`);
  assertValidationRecord(imageResult.container_validation, {
    coreField: "container_core",
    label: `${lane.id}/${distribution} image`,
  });
  imageResult.container_validation = markPublicationVerified(
    imageResult.container_validation,
    "published package metadata and image inputs verified",
  );
  const provenance = skipPublication
    ? ""
    : await writeImageProvenance(lane, imageResult, distribution, packageProvenanceUrl);
  if (!skipPublication)
    await recordImage(imageResult, distribution, provenance, baseKey, packageProvenanceUrl);
  return {
    distribution,
    imageResult: { ...imageResult, provenance },
    imageCheckpoint: {
      status: "published",
      source_commit: lane.sourceCommit,
      package_candidate: publishedCandidate,
      base_image: imageResult.base_image,
      base_image_digest: imageResult.base_image_digest,
      distribution,
      provenance,
      result: imageResult,
    },
  };
}
