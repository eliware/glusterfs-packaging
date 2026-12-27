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
  if (!catalog.images.some((record) => record.image?.digest === imageResult?.digest))
    failures.push(`${lane.id}/${distribution}: missing catalog image record`);
}
