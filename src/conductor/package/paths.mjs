import path from "node:path";
import packagePublicationRelativePath from "../../publication/paths/package-relative.mjs";
import catalogRepositoryLinks from "../../catalog-repositories.mjs";

export default function createPackagePaths(env) {
  const candidateFor = (lane) => `${lane.id}-${lane.version}`;
  const publicationOptions = (lane) => ({
    packageFormat: lane.format,
    distribution: lane.distribution,
    suite: lane.suite,
    channel: lane.channel,
    candidate: candidateFor(lane),
  });
  const publishedPackageRoot = (lane) =>
    path.posix.join(
      env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"),
      packagePublicationRelativePath(publicationOptions(lane)),
    );
  const publishedRepositoryPath = (lane) =>
    path.posix.join(publishedPackageRoot(lane), "repodata/repomd.xml");
  const packageRepositoryUrl = (lane, candidate = candidateFor(lane)) =>
    catalogRepositoryLinks({ ...publicationOptions(lane), candidate }).repositories.rpm;
  return { publishedPackageRoot, publishedRepositoryPath, packageRepositoryUrl };
}
