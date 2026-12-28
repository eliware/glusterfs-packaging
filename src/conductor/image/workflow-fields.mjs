export default async function createImageWorkflowFields({
  lane,
  image,
  imageCandidateId,
  rpmRepoUrl,
  publishedRpmMetadataSha256,
  packageProvenanceUrl,
  publishedCandidate,
  packageRepositoryRoot,
  packageSigningKeyRoot,
  debRepository,
  skipPublication,
  baseKey,
  baseImages,
  baseImageDigests,
  workspaceRoot,
  run,
  repoRoot,
}) {
  const common = await createImageWorkflowEnvironment({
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
  });
  return lane.format === "rpm"
    ? {
        ...common,
        rpm_repo_url: rpmRepoUrl,
        rpm_metadata_sha256: skipPublication ? "mock" : publishedRpmMetadataSha256,
        image_aliases: lane.channel === "stable" ? lane.version : "",
      }
    : { ...common, deb_repo_url: debRepository };
}
import createImageWorkflowEnvironment from "./workflow-fields/environment.mjs";
