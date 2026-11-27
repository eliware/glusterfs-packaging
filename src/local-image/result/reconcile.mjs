import { readFile } from "node:fs/promises";
import { parseJson } from "../../serialization.mjs";
import writeLocalImageResult from "./write/result.mjs";
export default async function reconcilePendingImagePublication(file, commandRunner) {
  const pending = parseJson(await readFile(file, "utf8"), `pending image publication ${file}`);
  if (pending.status !== "pending")
    throw new Error(`unsupported pending publication state: ${pending.status}`);
  await writeLocalImageResult({
    image: pending.image,
    aliases: pending.aliases || [],
    version: pending.version,
    distribution: pending.distribution,
    packageFormat: pending.package_format,
    packageCandidate: pending.package_candidate,
    packageProvenance: pending.package_provenance,
    baseImage: pending.base_image,
    baseImageDigest: pending.base_image_digest,
    sourceRef: pending.source_ref,
    sourceCommit: pending.source_commit,
    packagingCommit: pending.packaging_commit,
    rpmRepoUrl: pending.rpm_repo_url,
    rpmMetadataSha256: pending.rpm_metadata_sha256,
    debRepoUrl: pending.deb_repo_url,
    buildLog: pending.build_log,
    validationFile: pending.validation_file,
    runtime: pending.runtime || "docker",
    conductorRunId: pending.conductor_run_id,
    outputFile: pending.output_file,
    publicationStateFile: file,
    requirePublishedDigest: true,
    run: commandRunner,
  });
  return parseJson(
    await readFile(pending.output_file, "utf8"),
    `reconciled image result ${pending.output_file}`,
  );
}
