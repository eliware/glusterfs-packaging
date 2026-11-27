import { withMetadataVersion } from "../../metadata/version.mjs";
import catalogRepositoryLinks from "../../catalog-repositories.mjs";
import { assertValidationRecord } from "../../validation-schema.mjs";

export default async function createCatalogRecord({
  args,
  required,
  settings,
  read,
  validate = assertValidationRecord,
}) {
  const { channel, candidate, packageOnly, imageReference, imageDigest } = settings;
  const imageTag = imageReference ? imageReference.split(":").at(-1) : "";
  const imagePackageCandidate = args.get("package-candidate") || "";
  const imageBase = args.get("base-image") || "";
  const imageBaseDigest = args.get("base-image-digest") || "";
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
  let validation = null;
  if (args.get("validation-file"))
    validation = JSON.parse(await read(args.get("validation-file"), "utf8"));
  let containerValidation = null;
  if (args.get("container-validation-file"))
    containerValidation = JSON.parse(await read(args.get("container-validation-file"), "utf8"));
  if (validation) validate(validation, { coreField: "package_core", label: "package" });
  if (containerValidation)
    validate(containerValidation, { coreField: "container_core", label: "container" });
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
          package: {
            format: packageFormat,
            distribution,
            suite: args.get("suite") || null,
            version: args.get("package-version") || required("version"),
            repositories: repositoryLinks.repositories,
            ...(packageProvenanceUrl ? { provenance: { url: packageProvenanceUrl } } : {}),
          },
        }
      : {
          image: {
            repository: imageReference.split(":")[0],
            distribution,
            package_candidate: imagePackageCandidate,
            base_image: imageBase,
            exact_tag: imageTag,
            reference: imageReference,
            digest: imageDigest,
            aliases: (args.get("image-aliases") || "").split(",").filter(Boolean),
            base: {
              digest: imageBaseDigest || "unknown",
              short: imageBaseDigest.replace(/^sha256:/, "").slice(0, 8) || "unknown",
            },
            ...(provenanceUrl ? { provenance: { url: provenanceUrl } } : {}),
            ...(packageProvenanceUrl ? { package_provenance: { url: packageProvenanceUrl } } : {}),
          },
        }),
  });
  if (!packageOnly) {
    if (!imageReference || !imageDigest.startsWith("sha256:"))
      throw new Error("image catalog record requires an immutable digest");
    if (!imagePackageCandidate || !imageBase || !imageBaseDigest)
      throw new Error("image catalog record requires package candidate and immutable base image");
    if (!provenanceUrl || !packageProvenanceUrl)
      throw new Error("image catalog record requires package and image provenance");
    if (!containerValidation) throw new Error("image catalog record requires container validation");
  } else if (!packageProvenanceUrl) {
    throw new Error("package catalog record requires package provenance");
  }
  return { record, packageFormat, distribution, publicationGeneration, packageProvenanceUrl };
}
