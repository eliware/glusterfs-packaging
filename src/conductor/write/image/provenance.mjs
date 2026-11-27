import path from "node:path";

export default async function writeImageProvenance({
  lane,
  imageResult,
  distribution,
  packageProvenanceUrl,
  env,
  runId,
  repoRoot,
  mkdir,
  writeFile,
  exists,
  runInteractive,
  rm,
}) {
  const publicationRoot = env("PUBLISH_ROOT", "/mnt/pvc/gluster-repository-http");
  const outputDir = path.join(publicationRoot, "metadata", "runs", runId, lane.id, distribution);
  const recordFile = path.join(outputDir, ".provenance-record.json");
  const validationFile = path.join(outputDir, "container-validation.json");
  await mkdir(outputDir, { recursive: true });
  await writeFile(
    validationFile,
    `${JSON.stringify(imageResult.container_validation || {}, null, 2)}\n`,
  );
  const record = {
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
    workflow: imageResult.workflow || null,
    workflow_run_id: imageResult.run_id || null,
    build_log: imageResult.build_log || null,
    workflow_url: imageResult.run_id
      ? `https://github.com/eliware/glusterfs-packaging/actions/runs/${imageResult.run_id}`
      : null,
  };
  await writeFile(recordFile, `${JSON.stringify(record, null, 2)}\n`);
  const args = [
    path.join(repoRoot, "bin/write-provenance.mjs"),
    "--output-dir",
    outputDir,
    "--record-json",
    recordFile,
    "--asset",
    "container-validation",
    validationFile,
  ];
  if (imageResult.build_log && (await exists(imageResult.build_log)))
    args.push("--asset", "image-build-log", imageResult.build_log);
  await runInteractive("node", args, { env: process.env, silent: true });
  await runInteractive("node", [path.join(repoRoot, "bin/verify-provenance.mjs"), outputDir], {
    silent: true,
  });
  await rm(recordFile, { force: true });
  await rm(validationFile, { force: true });
  return `/metadata/runs/${runId}/${lane.id}/${distribution}/provenance.json`;
}
