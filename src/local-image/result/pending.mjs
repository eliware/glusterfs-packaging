import writeAtomic from "./write/atomic.mjs";
import publicationStateFile from "./publication-state-file.mjs";
export default async function writePendingImagePublication(config) {
  await writeAtomic(publicationStateFile(config), {
    status: "pending",
    created: new Date().toISOString(),
    image: config.image,
    aliases: config.aliases || [],
    version: config.version,
    distribution: config.distribution,
    package_format: config.packageFormat,
    package_candidate: config.packageCandidate,
    package_provenance: config.packageProvenance,
    base_image: config.baseImage,
    base_image_digest: config.baseImageDigest,
    source_ref: config.sourceRef,
    source_commit: config.sourceCommit,
    packaging_commit: config.packagingCommit,
    rpm_repo_url: config.rpmRepoUrl,
    rpm_metadata_sha256: config.rpmMetadataSha256,
    deb_repo_url: config.debRepoUrl,
    build_log: config.buildLog,
    validation_file: config.validationFile,
    runtime: config.runtime,
    conductor_run_id: config.conductorRunId,
    output_file: config.outputFile,
  });
}
