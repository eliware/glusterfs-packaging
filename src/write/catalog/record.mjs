import createPackageRecord from "./record/package.mjs";
import createImageRecord from "./record/image.mjs";
import { default as withMetadataVersion } from "../../metadata/version/with-version.mjs";
import catalogRepositoryLinks from "../../catalog-repositories.mjs";
import { default as assertValidationRecord } from "../../validation-schema/assert-record.mjs";
import loadCatalogValidations from "./validation.mjs";

export default async function createCatalogRecord({
  args,
  required,
  settings,
  read,
  validate = assertValidationRecord,
}) {
  const { channel, candidate, packageOnly } = settings;
  const distribution = args.get("distribution") || "centos-stream";
  const packageFormat =
    args.get("package-format") || (["debian", "ubuntu"].includes(distribution) ? "deb" : "rpm");
  const repositoryLinks = catalogRepositoryLinks({
    packageFormat,
    distribution,
    channel,
    candidate,
    suite: args.get("suite") || undefined,
  });
  const provenanceUrl = args.get("provenance") || "";
  const packageProvenanceUrl = args.get("package-provenance") || provenanceUrl;
  const publicationGeneration = args.get("generation") || null;
  const { validation, containerValidation } = await loadCatalogValidations({
    args,
    read,
    validate,
  });
  const record = withMetadataVersion({
    channel,
    distribution,
    version: required("version"),
    built: required("built"),
    candidate,
    source: {
      ref: args.get("source-ref") || "release",
      commit: args.get("source-commit") || "unknown",
    },
    ...(validation ? { validation } : {}),
    ...(containerValidation ? { container_validation: containerValidation } : {}),
    ...(validation?.repository_integrity
      ? { repository_integrity: validation.repository_integrity }
      : {}),
    ...(validation?.provenance_verification
      ? { provenance_verification: validation.provenance_verification }
      : {}),
    ...(provenanceUrl ? { provenance: { url: provenanceUrl } } : {}),
    ...(repositoryLinks.rpm_repo
      ? { rpm_repo: args.get("rpm-repo") || repositoryLinks.rpm_repo }
      : { deb_repos: repositoryLinks.deb_repos }),
    ...(packageOnly
      ? {
          package: createPackageRecord({
            args,
            required,
            packageFormat,
            distribution,
            repositoryLinks,
            packageProvenanceUrl,
          }),
        }
      : {
          image: createImageRecord({
            args,
            settings,
            distribution,
            provenanceUrl,
            packageProvenanceUrl,
            containerValidation,
          }),
        }),
  });
  return { record, packageFormat, distribution, publicationGeneration, packageProvenanceUrl };
}
