import createValidationDependencies from "./final-validation/dependencies.mjs";
import validatePackage from "./final-validation/package.mjs";
import validateImages from "./final-validation/image.mjs";
import createMetadataCheck from "./final-validation/metadata.mjs";
import validatePublicationCatalog from "./final-validation/catalog.mjs";
export default async function validatePublishedArtifacts(input) {
  const { results, lanes, publicationRoot, publishedPackageRoot, log, dependencies } = input;
  const services = createValidationDependencies(dependencies);
  const {
    exists: fileExists,
    assertMetadataDocument: checkMetadataDocument,
    readMetadata: readMetadataFile,
    assertValidationRecord: checkValidationRecord,
    findReleaseConsistencyIssues: findConsistencyIssues,
    publicationFile: resolvePublicationFile,
  } = services;
  const { catalog, failures, laneFailures } = await validatePublicationCatalog({
    results,
    lanes,
    publicationRoot,
    readMetadata: readMetadataFile,
    findReleaseConsistencyIssues: findConsistencyIssues,
  });
  const checkMetadata = createMetadataCheck(readMetadataFile, failures);
  for (let index = 0; index < lanes.length; index += 1) {
    const lane = lanes[index];
    const outcome = results[index];
    if (outcome.status !== "fulfilled") {
      continue;
    }
    const value = outcome.value;
    await validatePackage({
      lane,
      value,
      publicationRoot,
      publishedPackageRoot,
      fileExists,
      resolvePublicationFile,
      checkMetadata,
      checkMetadataDocument,
      checkValidationRecord,
      failures,
    });
    await validateImages({
      lane,
      value,
      publicationRoot,
      resolvePublicationFile,
      checkMetadata,
      checkMetadataDocument,
      checkValidationRecord,
      catalog,
      failures,
    });
  }
  failures.push(...laneFailures);
  if (failures.length)
    throw new Error(`final publication validation failed: ${failures.join("; ")}`);
  log("final publication validation passed", `${lanes.length} lanes`);
}
