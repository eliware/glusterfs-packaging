import { readFile, rm } from "node:fs/promises";
import { parseJson } from "../../../serialization.mjs";
import writeAtomic from "./atomic.mjs";
import publicationStateFile from "../publication-state-file.mjs";
export default async function writeLocalImageResult(config) {
  const pushedDigest = (
    await config.run(
      config.runtime,
      ["image", "inspect", "--format", "{{range .RepoDigests}}{{println .}}{{end}}", config.image],
      { capture: true },
    )
  ).stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => {
      const reference = config.image.split("@", 1)[0];
      const slash = reference.lastIndexOf("/");
      const colon = reference.lastIndexOf(":");
      const repository = colon > slash ? reference.slice(0, colon) : reference;
      return line.startsWith(`${repository}@sha256:`);
    })
    ?.split("@")[1];
  if (config.requirePublishedDigest && !pushedDigest)
    throw new Error(`no published digest found for ${config.image}`);
  const validation = parseJson(
    await readFile(config.validationFile, "utf8"),
    "container validation",
  );
  const result = {
    image: config.image,
    digest: pushedDigest || "local",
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
    container_validation: validation,
    workflow: null,
    run_id: config.conductorRunId,
  };
  await writeAtomic(config.outputFile, result);
  await rm(publicationStateFile(config), { force: true });
  console.log(JSON.stringify(result));
}
