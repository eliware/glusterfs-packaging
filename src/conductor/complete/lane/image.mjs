export default async function completeLaneImage({
  lane,
  distribution,
  imageResultFile,
  recoveredImageResult,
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
    ["distribution", distribution],
    ["package_candidate", fields.package_candidate],
    ["base_image", fields.base_image],
    ["base_image_digest", fields.base_image_digest],
  ];
  for (const [field, expected] of expectedFields)
    if (imageResult[field] !== expected)
      throw new Error(`${lane.id}/${distribution}: image result ${field} does not match the lane`);
  if (!skipPublication && !/^sha256:[a-f0-9]{64}$/.test(imageResult.digest || ""))
    throw new Error(`${lane.id}/${distribution}: image result has an invalid immutable digest`);
  if (!skipPublication) {
    const expectedIdentity = {
      run_id: imageResult.run_id,
      lane: lane.id,
      request_id: imageResult.request_id,
      attempt: imageResult.attempt,
      distribution,
      stage: "smoke-3",
      source_commit: lane.sourceCommit,
      candidate_digest: imageResult.digest,
    };
    for (const field of ["smoke_job_result", "smoke_identity"]) {
      const observed = imageResult.container_validation[field];
      if (
        !observed ||
        Object.entries(expectedIdentity).some(([name, value]) => observed[name] !== value)
      )
        throw new Error(`${lane.id}/${distribution}: recovered Smoke-3 ${field} does not match`);
    }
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
      status: "published",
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
