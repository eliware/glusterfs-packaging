export default function createPackageRecord({
  args,
  required,
  packageFormat,
  distribution,
  repositoryLinks,
  packageProvenanceUrl,
}) {
  const record = {
    format: packageFormat,
    distribution,
    suite: args.get("suite") || null,
    version: args.get("package-version") || required("version"),
    repositories: repositoryLinks.repositories,
    ...(packageProvenanceUrl ? { provenance: { url: packageProvenanceUrl } } : {}),
  };
  if (!packageProvenanceUrl) throw new Error("package catalog record requires package provenance");
  return record;
}
