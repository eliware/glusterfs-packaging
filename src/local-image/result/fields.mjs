const fields = [
  ["version", "version"],
  ["distribution", "distribution"],
  ["packageFormat", "package_format"],
  ["packageCandidate", "package_candidate"],
  ["packageProvenance", "package_provenance"],
  ["baseImage", "base_image"],
  ["baseImageDigest", "base_image_digest"],
  ["sourceRef", "source_ref"],
  ["sourceCommit", "source_commit"],
  ["packagingCommit", "packaging_commit"],
  ["rpmRepoUrl", "rpm_repo_url"],
  ["rpmMetadataSha256", "rpm_metadata_sha256"],
  ["debRepoUrl", "deb_repo_url"],
  ["buildLog", "build_log"],
];

export default function imageFields(value, toConfig = false) {
  return Object.fromEntries(
    fields.map(([key, field]) => (toConfig ? [key, value[field]] : [field, value[key]])),
  );
}
