import { default as exists } from "../../lib/exists.mjs";
import { default as assertMetadataDocument } from "../../metadata/version/assert/document.mjs";
import { default as readMetadata } from "../../metadata/io/read.mjs";
import { default as assertValidationRecord } from "../../validation-schema/assert-record.mjs";
import findReleaseConsistencyIssues from "../../release/consistency.mjs";
import { default as publicationFile } from "../../publication/paths/file.mjs";
export default function createValidationDependencies(dependencies) {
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
  return services;
}
