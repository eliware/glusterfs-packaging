import path from "node:path";
import validatePackage from "./final-validation/package.mjs";
import validateImages from "./final-validation/image.mjs";
import createMetadataCheck from "./final-validation/metadata.mjs";
import { exists } from "../lib.mjs";
import { assertMetadataDocument } from "../metadata/version.mjs";
import { readMetadata } from "../metadata/io.mjs";
import { assertValidationRecord } from "../validation-schema.mjs";
import findReleaseConsistencyIssues from "../release/consistency.mjs";
import { publicationFile } from "../publication/paths.mjs";
export default async function validatePublishedArtifacts(input) {
  const { results, lanes, publicationRoot, publishedPackageRoot, log, dependencies } = input;
  const services = Object.assign(
    {
      exists,
      assertMetadataDocument,
      readMetadata,
      assertValidationRecord,
      findReleaseConsistencyIssues,
      publicationFile,
    },
    dependencies,
  );
  const {
    exists: fileExists,
    assertMetadataDocument: checkMetadataDocument,
    readMetadata: readMetadataFile,
    assertValidationRecord: checkValidationRecord,
    findReleaseConsistencyIssues: findConsistencyIssues,
    publicationFile: resolvePublicationFile,
  } = services;
  const catalogPath = path.join(publicationRoot, "metadata/catalog.json");
  const catalog = await readMetadataFile(catalogPath, {
    required: ["schema", "stable", "preview", "packages", "images"],
  });
  const failures = [];
  const consistencyCheckpoints = Object.fromEntries(
    results.flatMap((result, index) =>
      result.status === "fulfilled" ? [[lanes[index].id, result.value]] : [],
    ),
  );
  failures.push(
    ...findConsistencyIssues({
      checkpoints: consistencyCheckpoints,
      catalog,
    }),
  );
  const checkMetadata = createMetadataCheck(readMetadataFile, failures);
  for (let index = 0; index < lanes.length; index += 1) {
    const lane = lanes[index];
    const outcome = results[index];
    if (outcome.status !== "fulfilled") {
      failures.push(
        `${lane.id}: lane did not complete successfully: ${outcome.reason?.message || String(outcome.reason)}`,
      );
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
  if (failures.length)
    throw new Error(`final publication validation failed: ${failures.join("; ")}`);
  log("final publication validation passed", `${lanes.length} lanes`);
}
