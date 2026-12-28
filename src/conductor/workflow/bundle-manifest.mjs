export default function createBundleManifest({
  request_id,
  lane,
  source_commit,
  workflow_revision,
  conductor_revision,
  builder_image,
  run_id,
  attempt,
  files,
}) {
  return {
    request_id,
    lane,
    source_commit,
    workflow_revision,
    conductor_revision,
    builder_image,
    run_id,
    attempt,
    files: files.map(({ name, sha256 }) => ({ name, sha256 })),
  };
}
