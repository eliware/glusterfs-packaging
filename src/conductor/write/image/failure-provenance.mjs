import path from "node:path";

export default async function writeImageFailureProvenance({
  lane,
  distribution,
  packageCandidate,
  error,
  dryRun,
  skipPublication,
  env,
  runId,
  baseImages,
  baseImageDigests,
  repoRoot,
  mkdir,
  writeFile,
  runInteractive,
}) {
  if (dryRun || skipPublication) return "";
  const publicationRoot = env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository");
  const outputDir = path.join(
    publicationRoot,
    "metadata",
    "runs",
    runId,
    lane.id,
    distribution,
    "failure",
  );
  const recordFile = path.join(outputDir, "failure-record.json");
  const record = {
    kind: "image-failure",
    status: "failed",
    run_id: runId,
    lane: lane.id,
    version: lane.version,
    distribution,
    source: { ref: lane.sourceRef, commit: lane.sourceCommit },
    package_candidate: packageCandidate,
    base_image: error?.base_key ? baseImages[error.base_key] : null,
    base_image_digest: error?.base_key ? baseImageDigests[error.base_key] : null,
    error: "Image build failed. See the local conductor logs.",
    failed_at: new Date().toISOString(),
  };
  await mkdir(outputDir, { recursive: true });
  await writeFile(recordFile, `${JSON.stringify(record, null, 2)}\n`);
  await runInteractive(
    "node",
    [
      path.join(repoRoot, "bin/write-provenance.mjs"),
      "--output-dir",
      outputDir,
      "--record-json",
      recordFile,
    ],
    { env: process.env, silent: true },
  );
  await runInteractive("node", [path.join(repoRoot, "bin/verify-provenance.mjs"), outputDir], {
    silent: true,
  });
  return `/metadata/runs/${runId}/${lane.id}/${distribution}/failure/provenance.json`;
}
