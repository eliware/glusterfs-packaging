export default function validateImageResult({
  lane,
  distribution,
  imageResult,
  catalog,
  checkMetadataDocument,
  checkValidationRecord,
  failures,
}) {
  if (!/^sha256:[a-f0-9]{64}$/.test(imageResult?.digest || ""))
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
  const expectedCandidate = `${lane.id}-${lane.version}`;
  if (
    !catalog.images.some(
      (record) =>
        record.image?.digest === imageResult?.digest &&
        record.image?.reference === imageResult?.image &&
        record.image?.distribution === distribution &&
        record.image?.package_candidate === expectedCandidate &&
        record.source_commit === lane.sourceCommit &&
        record.image?.provenance?.url === imageResult?.provenance &&
        record.image?.package_provenance?.url === imageResult?.package_provenance &&
        record.image?.base_image === imageResult?.base_image &&
        record.image?.base?.digest === imageResult?.base_image_digest,
    )
  )
    failures.push(`${lane.id}/${distribution}: missing catalog image record`);
}
