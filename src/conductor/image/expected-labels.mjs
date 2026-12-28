export default function expectedImageLabels({ lane, distribution, fields }) {
  const labels = {
    "org.opencontainers.image.version": fields.version,
    "org.opencontainers.image.revision": fields.packaging_commit,
    "org.eliware.gluster.base-image.digest": fields.base_image_digest,
    "org.eliware.gluster.base-image.reference": fields.base_image,
    "org.eliware.gluster.source-ref": fields.source_ref,
    "org.eliware.gluster.source-commit": fields.source_commit,
    "org.eliware.gluster.distribution": distribution,
    "org.eliware.gluster.package-candidate": fields.package_candidate,
    "org.eliware.gluster.package-provenance": fields.package_provenance,
    "org.eliware.gluster.package-source": "local-signed-repository",
  };
  if (lane.format === "rpm") {
    labels["org.eliware.gluster.rpm-repository"] = fields.rpm_repo_url;
    labels["org.eliware.gluster.rpm-metadata-sha256"] = fields.rpm_metadata_sha256;
  } else if (lane.format === "deb") {
    labels["org.eliware.gluster.deb-repository"] = fields.deb_repo_url;
  } else throw new Error("image labels require an RPM or DEB lane");
  return labels;
}
