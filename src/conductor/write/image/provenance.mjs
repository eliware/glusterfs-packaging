import path from "node:path";
import createImageProvenanceRecord from "./provenance-record.mjs";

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
  const publicationRoot = env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository");
  const outputDir = path.join(publicationRoot, "metadata", "runs", runId, lane.id, distribution);
  const recordFile = path.join(outputDir, ".provenance-record.json");
  const validationFile = path.join(outputDir, "container-validation.json");
  await mkdir(outputDir, { recursive: true });
  await writeFile(
    validationFile,
    `${JSON.stringify(imageResult.container_validation || {}, null, 2)}\n`,
  );
  const record = createImageProvenanceRecord({
    lane,
    imageResult,
    distribution,
    packageProvenanceUrl,
    runId,
  });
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
  if (imageResult.build?.provider === "buildkit") {
    const proofExists =
      imageResult.build_proof_file && (await exists(imageResult.build_proof_file));
    const signatureExists =
      imageResult.build_proof_signature_file &&
      (await exists(imageResult.build_proof_signature_file));
    if (!proofExists || !signatureExists)
      throw new Error("direct image BuildKit proof and signature files are required");
    args.push("--asset", "build-proof", imageResult.build_proof_file);
    args.push("--asset", "build-proof-signature", imageResult.build_proof_signature_file);
  }
  await runInteractive("node", args, { env: process.env, silent: true });
  await runInteractive("node", [path.join(repoRoot, "bin/verify-provenance.mjs"), outputDir], {
    silent: true,
  });
  await rm(recordFile, { force: true });
  await rm(validationFile, { force: true });
  return `/metadata/runs/${runId}/${lane.id}/${distribution}/provenance.json`;
}
