import createPackageRecord from "./record/package.mjs";

import { default as withMetadataVersion } from "../../metadata/version/with-version.mjs";
import catalogRepositoryLinks from "../../catalog-repositories.mjs";

import loadCatalogValidations from "./validation.mjs";

export default async function createCatalogRecord({ args, required, settings, read, validate }) {
  const { channel, candidate } = settings;
  const commit = args.get("source-commit");
  if (!/^[0-9a-f]{40}$/i.test(commit)) throw new Error("source-commit must be a full commit SHA");
  const distribution = required("distribution");
  const packageFormat = required("package-format");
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
  const { validation } = await loadCatalogValidations({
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
      commit,
    },
    ...(validation ? { validation } : {}),
    ...(validation?.repository_integrity
      ? { repository_integrity: validation.repository_integrity }
      : {}),
    ...(validation?.provenance_verification
      ? { provenance_verification: validation.provenance_verification }
      : {}),
    ...(provenanceUrl ? { provenance: { url: provenanceUrl } } : {}),
    rpm_repo: repositoryLinks.rpm_repo,
    package: createPackageRecord({
      args,
      required,
      packageFormat,
      distribution,
      repositoryLinks,
      packageProvenanceUrl,
    }),
  });
  return { record, packageFormat, distribution, publicationGeneration, packageProvenanceUrl };
}
