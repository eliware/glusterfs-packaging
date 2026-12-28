export default function createImageProvenanceRecord({
  lane,
  imageResult,
  distribution,
  packageProvenanceUrl,
  runId,
}) {
  const directBuild = imageResult.build?.provider === "buildkit";
  return {
    kind: "image",
    run_id: runId,
    lane: lane.id,
    channel: lane.channel,
    version: lane.version,
    distribution,
    image: imageResult.image,
    digest: imageResult.digest,
    package_provenance: packageProvenanceUrl,
    package_repository: imageResult.rpm_repo_url || imageResult.deb_repo_url || null,
    package_metadata_sha256: imageResult.rpm_metadata_sha256 || null,
    source: { ref: lane.sourceRef, commit: lane.sourceCommit },
    packaging_commit: imageResult.packaging_commit || null,
    base_image: imageResult.base_image || null,
    base_image_digest: imageResult.base_image_digest || null,
    ...(directBuild
      ? { build: imageResult.build }
      : {
          workflow: imageResult.workflow || null,
          workflow_run_id: imageResult.run_id || null,
          workflow_url: imageResult.run_id
            ? `https://github.com/eliware/glusterfs-packaging/actions/runs/${imageResult.run_id}`
            : null,
        }),
  };
}
