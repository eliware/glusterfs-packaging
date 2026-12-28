export default function createImageBuildArguments({ lane, distribution, fields }) {
  if (!lane || !["rpm", "deb"].includes(lane.format))
    throw new Error("image build requires an RPM or DEB lane");
  if (!/^sha256:[a-f0-9]{64}$/.test(fields.base_image_digest || ""))
    throw new Error("image base must use a verified SHA256 digest");
  const args = [
    `BASE_IMAGE=${fields.base_image}`,
    `BASE_IMAGE_RESOLVED=${fields.base_image}@${fields.base_image_digest}`,
    `BASE_IMAGE_DIGEST=${fields.base_image_digest}`,
    `DISTRIBUTION=${distribution}`,
    `PACKAGING_COMMIT=${fields.packaging_commit}`,
    `SOURCE_REF=${fields.source_ref}`,
    `SOURCE_COMMIT=${fields.source_commit}`,
    `PACKAGE_CANDIDATE=${fields.package_candidate}`,
    `PACKAGE_PROVENANCE=${fields.package_provenance}`,
  ];
  if (lane.format === "rpm")
    args.push(
      `RELEASE_VERSION=${fields.version}`,
      `RPM_REPO_URL=${fields.rpm_repo_url}`,
      `RPM_METADATA_SHA256=${fields.rpm_metadata_sha256}`,
    );
  else args.push(`GLUSTER_VERSION=${fields.version}`, `DEB_REPO_URL=${fields.deb_repo_url}`);
  return args;
}
