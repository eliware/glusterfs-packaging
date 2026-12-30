import validateImageProvenance from "./image/provenance.mjs";
import validateImageResult from "./image/result.mjs";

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
      await validateImageProvenance({
        lane,
        distribution,
        provenance: imageFailure.provenance,
        failure: true,
        publicationRoot,
        resolvePublicationFile,
        checkMetadata,
        failures,
      });
      continue;
    }
    const image = value.images?.[distribution];
    const document = await validateImageProvenance({
      lane,
      distribution,
      provenance: image?.provenance,
      publicationRoot,
      resolvePublicationFile,
      checkMetadata,
      failures,
    });
    const imageResult =
      value.image_results?.find((item) => item.distribution === distribution) || image?.result;
    validateImageResult({
      lane,
      distribution,
      imageResult,
      checkpoint: image,
      proof: document?.record,
      catalog,
      checkMetadataDocument,
      checkValidationRecord,
      failures,
    });
  }
}
