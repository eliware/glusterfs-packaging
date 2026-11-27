import path from "node:path";

export default function createPackagePaths(env) {
  const publishedPackageRoot = (lane) => {
    const root = env("PUBLISH_ROOT", "/mnt/pvc/gluster-repository-http");
    const candidate = `${lane.id}-${lane.version}`;
    if (lane.format === "rpm")
      return path.posix.join(
        root,
        "el10",
        "x86_64",
        lane.channel === "preview" ? "previews" : "stable",
        ...(lane.channel === "preview" ? [candidate] : []),
      );
    return path.posix.join(
      root,
      lane.distribution,
      lane.suite,
      "amd64",
      lane.channel === "preview" ? "previews" : "stable",
      ...(lane.channel === "preview" ? [candidate] : []),
    );
  };
  const publishedRepositoryPath = (lane) =>
    path.posix.join(
      publishedPackageRoot(lane),
      lane.format === "rpm" ? "repodata/repomd.xml" : "dists/stable/Release",
    );
  const packageRepositoryUrl = (lane, candidate = `${lane.id}-${lane.version}`) =>
    lane.format === "rpm"
      ? `/el10/x86_64/${lane.channel === "preview" ? `previews/${candidate}` : "stable"}/`
      : `/${lane.distribution}/${lane.suite}/amd64/${lane.channel === "preview" ? `previews/${candidate}` : "stable"}/`;
  return { publishedPackageRoot, publishedRepositoryPath, packageRepositoryUrl };
}
