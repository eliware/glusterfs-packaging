import path from "node:path";
import { cp, rename } from "node:fs/promises";

export default async function publishFullCandidateCatalog({
  candidate,
  containerValidationFile,
  digest,
  generation,
  image,
  mode,
  provenanceUrl,
  publishRoot,
  repoRoot,
  removeMisplacedDebPreview,
  runInteractive,
  validationFile,
  version,
  env,
}) {
  const catalogNext = path.join(publishRoot, "metadata/catalog.json.next");
  await runInteractive("node", [
    path.join(repoRoot, "bin/write-catalog.mjs"),
    "--output",
    catalogNext,
    "--publish-root",
    publishRoot,
    "--channel",
    mode,
    "--version",
    version,
    "--built",
    new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    "--image",
    image,
    "--digest",
    digest,
    "--candidate",
    candidate,
    "--package-candidate",
    env("PACKAGE_CANDIDATE", candidate),
    "--generation",
    generation,
    "--image-aliases",
    env("IMAGE_ALIASES", ""),
    "--base-image-digest",
    env("BASE_IMAGE_DIGEST", ""),
    "--base-image",
    env("BASE_IMAGE", ""),
    "--source-ref",
    env("SOURCE_REF", mode === "preview" ? "devel" : `v${version}`),
    "--source-commit",
    env("SOURCE_COMMIT", "unknown"),
    "--validation-file",
    validationFile,
    "--container-validation-file",
    containerValidationFile,
    "--distribution",
    env("IMAGE_DISTRIBUTION", "centos-stream"),
    ...(provenanceUrl ? ["--provenance", provenanceUrl] : []),
  ]);
  await rename(catalogNext, path.join(publishRoot, "metadata/catalog.json"));
  const repositoryFile = path.join(publishRoot, "glusterfs-el10.repo");
  await cp(path.join(repoRoot, "templates/glusterfs-el10.repo"), `${repositoryFile}.next`);
  await rename(`${repositoryFile}.next`, repositoryFile);
  await runInteractive("node", [
    path.join(repoRoot, "bin/generate-repository-index.mjs"),
    "--root",
    publishRoot,
  ]);
  await runInteractive("node", [
    path.join(repoRoot, "bin/write-release-manifest.mjs"),
    "--root",
    publishRoot,
    "--generation",
    generation,
  ]);
  await removeMisplacedDebPreview();
}
