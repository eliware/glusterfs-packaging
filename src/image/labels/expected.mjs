export default function expectedImageLabels({
  packageFormat,
  version,
  baseImageReference,
  baseImageDigest,
  distribution,
  packagingCommit,
  sourceRef,
  sourceCommit,
  packageCandidate,
  packageProvenance,
  repositoryUrl,
  repositoryMetadataSha256 = "",
}) {
  const labels = {
    "org.opencontainers.image.version": version,
    "org.opencontainers.image.revision": packagingCommit,
    "org.eliware.gluster.base-image.digest": baseImageDigest,
    "org.eliware.gluster.base-image.reference": baseImageReference,
    "org.eliware.gluster.source-ref": sourceRef,
    "org.eliware.gluster.source-commit": sourceCommit,
    "org.eliware.gluster.distribution": distribution,
    "org.eliware.gluster.package-candidate": packageCandidate,
    "org.eliware.gluster.package-provenance": packageProvenance,
  };
  if (packageFormat === "rpm") {
    labels["org.eliware.gluster.rpm-repository"] = repositoryUrl;
    labels["org.eliware.gluster.rpm-metadata-sha256"] = repositoryMetadataSha256;
  } else labels["org.eliware.gluster.deb-repository"] = repositoryUrl;
  return labels;
}
