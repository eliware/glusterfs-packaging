import path from "node:path";

export default function resolveImagePublicationRepository({
  lane,
  packageCheckpoint,
  packageRecord,
  env,
  packageRepositoryUrl,
  packageCandidateForPublication,
  publishedRepositoryPath,
}) {
  const repositoryBase = env("REPOSITORY_BASE_URL", "https://glusterfs.eliware.org");
  const packageRepository =
    packageCheckpoint?.repository ||
    packageRepositoryUrl(
      lane,
      lane.channel === "preview" ? `${lane.id}-${lane.version}` : "stable",
    );
  const packageRoot =
    packageCheckpoint?.published_root ||
    publishedRepositoryPath(lane).replace(
      lane.format === "rpm" ? /\/repodata\/repomd\.xml$/ : /\/dists\/stable\/Release$/,
      "",
    );
  const publicationRoot = env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository");
  const relativePackageRoot = path.relative(publicationRoot, packageRoot);
  if (!relativePackageRoot || relativePackageRoot.startsWith(".."))
    throw new Error(`${lane.id}: package repository is outside PUBLISH_ROOT`);
  return {
    packageProvenanceUrl: `${repositoryBase}${packageRepository}provenance.json`,
    publishedCandidate: packageCandidateForPublication(lane, packageCheckpoint, packageRecord),
    packageRepositoryRoot: packageRoot,
    packageSigningKeyRoot: path.join(publicationRoot, "keys"),
    rpmRepoUrl: `${repositoryBase}${packageRepository}`,
    debRepository: `${repositoryBase}${packageRepository}`,
  };
}
