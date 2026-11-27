import path from "node:path";

export default async function prepareLaneImagePublication({
  lane,
  packageCheckpoint,
  packageRecord,
  skipPublication,
  env,
  packageRepositoryUrl,
  packageCandidateForPublication,
  publishedRepositoryPath,
  exists,
  run,
  log,
}) {
  const repositoryBase = env("REPOSITORY_BASE_URL", "https://glusterfs.eliware.org");
  const packageRepository =
    packageCheckpoint?.repository ||
    packageRepositoryUrl(
      lane,
      lane.channel === "preview" ? `${lane.id}-${lane.version}` : "stable",
    );
  const packageProvenance = `${packageRepository}provenance.json`;
  const packageProvenanceUrl = `${repositoryBase}${packageProvenance}`;
  const publishedCandidate = packageCandidateForPublication(lane, packageCheckpoint, packageRecord);
  let publishedRpmMetadataSha256;
  if (!skipPublication) {
    const publishedMetadata = packageCheckpoint?.published_root
      ? path.join(
          packageCheckpoint.published_root,
          lane.format === "rpm" ? "repodata/repomd.xml" : "dists/stable/Release",
        )
      : publishedRepositoryPath(lane);
    if (!(await exists(publishedMetadata)))
      throw new Error(`${lane.id}: published package metadata is missing at ${publishedMetadata}`);
    if (lane.format === "rpm") {
      publishedRpmMetadataSha256 = (
        await run("sha256sum", [publishedMetadata], { capture: true })
      ).stdout.split(/\s+/)[0];
      log(`${lane.id}: verified published RPM metadata`, publishedRpmMetadataSha256);
    } else log(`${lane.id}: verified published DEB metadata`, publishedMetadata);
  }
  return {
    packageProvenanceUrl,
    publishedCandidate,
    rpmRepoUrl: `${repositoryBase}${packageRepository}`,
    debRepository: `${repositoryBase}${packageRepository}`,
    publishedRpmMetadataSha256,
  };
}
