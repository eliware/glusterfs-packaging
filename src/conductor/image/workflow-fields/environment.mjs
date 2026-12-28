import readPackagingCommit from "../../write/package/commit.mjs";
export default async function createImageWorkflowEnvironment({
  lane,
  image,
  imageCandidateId,
  packageProvenanceUrl,
  publishedCandidate,
  packageRepositoryRoot,
  packageSigningKeyRoot,
  baseKey,
  baseImages,
  baseImageDigests,
  workspaceRoot,
  run,
  repoRoot,
}) {
  const packagingCommit = await readPackagingCommit({ repoRoot, run });
  return {
    channel: lane.channel === "preview" ? "preview" : "stable",
    version: lane.version,
    package_candidate: publishedCandidate,
    package_provenance: packageProvenanceUrl,
    package_repository_root: packageRepositoryRoot,
    package_signing_key_root: packageSigningKeyRoot,
    image_tag: image,
    base_image_digest: baseImageDigests[baseKey],
    base_image: baseImages[baseKey],
    source_ref: lane.sourceRef,
    source_commit: lane.sourceCommit,
    workspace_dir: workspaceRoot,
    candidate_id: imageCandidateId,
    packaging_commit: packagingCommit,
  };
}
