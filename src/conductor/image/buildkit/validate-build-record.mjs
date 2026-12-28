export default function validateImageBuildRecord({ build, lane, distribution, result }) {
  const expectedInputs = {
    format: lane.format,
    distribution,
    version: result.version,
    image_tag: result.image,
    base_image: result.base_image,
    base_image_digest: result.base_image_digest,
    package_candidate: result.package_candidate,
    package_provenance: result.package_provenance,
    repository_url: result.rpm_repo_url || result.deb_repo_url,
    repository_metadata_sha256: result.rpm_metadata_sha256 || "",
  };
  if (
    !build ||
    build.schema !== 1 ||
    build.provider !== "buildkit" ||
    !/^\d+$/.test(build.request_id || "") ||
    !Number.isSafeInteger(build.attempt) ||
    build.attempt < 1 ||
    typeof lane.id !== "string" ||
    lane.id.trim() === "" ||
    typeof lane.format !== "string" ||
    !/^[a-f0-9]{40}$/i.test(lane.sourceCommit || "") ||
    typeof distribution !== "string" ||
    distribution.trim() === "" ||
    typeof result.image !== "string" ||
    result.image.trim() === "" ||
    !/^sha256:[a-f0-9]{64}$/.test(result.digest || "") ||
    typeof result.version !== "string" ||
    result.version.trim() === "" ||
    typeof result.package_candidate !== "string" ||
    typeof result.package_provenance !== "string" ||
    typeof result.base_image !== "string" ||
    typeof result.base_image_digest !== "string" ||
    build.request_id !== result.request_id ||
    build.attempt !== result.attempt ||
    build.lane !== lane.id ||
    build.source_commit !== lane.sourceCommit ||
    build.manifest_digest !== result.digest ||
    !build.inputs ||
    Object.entries(expectedInputs).some(([key, value]) => build.inputs[key] !== value)
  )
    throw new Error(
      `${lane.id}/${distribution}: image BuildKit record does not match its candidate`,
    );
  return build;
}
