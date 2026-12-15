export default async function validateImages({
  lane,
  value,
  publicationRoot,
  resolvePublicationFile,
  checkMetadata,
  checkMetadataDocument,
  checkValidationRecord,
  catalog,
  failures,
}) {
  const expectedImages =
    lane.format === "rpm" ? ["centos-stream", "rocky", "alma", "oracle"] : [lane.distribution];
  for (const distribution of expectedImages) {
    const imageFailure = value.image_failures?.find(
      (failure) => failure.distribution === distribution,
    );
    if (imageFailure) {
      if (!imageFailure.provenance)
        failures.push(`${lane.id}/${distribution}: missing image failure provenance`);
      else
        await checkMetadata(
          resolvePublicationFile(publicationRoot, imageFailure.provenance),
          `${lane.id}/${distribution} image failure provenance`,
          ["schema", "record", "files", "checksums_sha256"],
        );
      continue;
    }
    const image = value.images?.[distribution];
    if (!image?.provenance) failures.push(`${lane.id}/${distribution}: missing image provenance`);
    else
      await checkMetadata(
        resolvePublicationFile(publicationRoot, image.provenance),
        `${lane.id}/${distribution} image provenance`,
        ["schema", "record", "files", "checksums_sha256"],
      );
    const imageResult =
      value.image_results?.find((item) => item.distribution === distribution) || image?.result;
    if (!imageResult?.digest?.startsWith("sha256:"))
      failures.push(`${lane.id}/${distribution}: missing image digest`);
    try {
      checkMetadataDocument(
        imageResult?.container_validation,
        `${lane.id}/${distribution} container validation`,
        ["run_id", "checks", "distributions"],
      );
      checkValidationRecord(imageResult.container_validation, {
        coreField: "container_core",
        label: `${lane.id}/${distribution} container`,
      });
    } catch (error) {
      failures.push(`${lane.id}/${distribution}: ${error.message}`);
    }
    if (!catalog.images.some((record) => record.image?.digest === imageResult?.digest))
      failures.push(`${lane.id}/${distribution}: missing catalog image record`);
  }
}
