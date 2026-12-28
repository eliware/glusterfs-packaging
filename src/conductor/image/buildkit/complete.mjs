export default async function completeImageBuild({
  lane,
  distribution,
  fields,
  runId,
  imageResultFile,
  imageBuildLog,
  requestId,
  build,
  output,
  proofDirectory,
  proofFiles,
  validation,
  source,
  sourceImage,
  labels,
  smokeEnvironment,
  skipPublication,
  publishImage,
  run,
  writeFile,
}) {
  const result = {
    image: fields.image_tag,
    digest: skipPublication ? "local" : sourceImage.digest,
    version: fields.version,
    distribution,
    package_format: lane.format,
    package_candidate: fields.package_candidate,
    package_provenance: fields.package_provenance,
    request_id: requestId,
    attempt: 1,
    build,
    image_export_file: output,
    build_proof_dir: proofDirectory,
    build_proof_file: proofFiles.proofPath,
    build_proof_signature_file: proofFiles.signaturePath,
    base_image: fields.base_image,
    base_image_digest: fields.base_image_digest,
    source_ref: fields.source_ref,
    source_commit: fields.source_commit,
    packaging_commit: fields.packaging_commit,
    rpm_repo_url: fields.rpm_repo_url,
    rpm_metadata_sha256: fields.rpm_metadata_sha256,
    deb_repo_url: fields.deb_repo_url,
    build_log: imageBuildLog,
    container_validation: validation,
    workflow: null,
    run_id: runId,
  };
  if (!skipPublication) {
    try {
      result.digest = await publishImage({
        source,
        destination: fields.image_tag,
        authFile: smokeEnvironment.CONDUCTOR_GHCR_AUTH_FILE,
        expectedLabels: labels,
        run,
      });
    } catch (error) {
      error.pendingPublication = {
        destination: fields.image_tag,
        digest: sourceImage.digest,
        result,
      };
      throw error;
    }
  }
  await writeFile(imageResultFile, `${JSON.stringify(result, null, 2)}\n`);
  return { imageResultFile, imageBuildLog, requestId, sourceDigest: sourceImage.digest };
}
