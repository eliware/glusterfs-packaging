import path from "node:path";
import { cp, rename } from "node:fs/promises";

export default async function publishPackageCatalog({
  candidate,
  generation,
  mode,
  packageFormat,
  provenanceUrl,
  publishRoot,
  repoRoot,
  runInteractive,
  validationFile,
  version,
  env,
}) {
  const repositoryFile = path.join(publishRoot, "glusterfs-el10.repo");
  const packageSuite = env("PACKAGE_SUITE", "");
  if (packageFormat === "rpm") {
    await cp(path.join(repoRoot, "templates/glusterfs-el10.repo"), `${repositoryFile}.next`);
    await rename(`${repositoryFile}.next`, repositoryFile);
  }
  await runInteractive("node", [
    path.join(repoRoot, "bin/write-catalog.mjs"),
    "--output",
    path.join(publishRoot, "metadata/catalog.json.next"),
    "--publish-root",
    publishRoot,
    "--generation",
    generation,
    "--package-only",
    "1",
    "--package-format",
    packageFormat,
    "--package-version",
    env("PACKAGE_VERSION", version),
    "--channel",
    mode === "preview" ? "preview" : "stable",
    "--version",
    version,
    "--candidate",
    candidate,
    "--distribution",
    env("PACKAGE_DISTRIBUTION", "unknown"),
    ...(packageSuite ? ["--suite", packageSuite] : []),
    "--built",
    new Date().toISOString(),
    "--source-ref",
    env("SOURCE_REF", "unknown"),
    "--source-commit",
    env("SOURCE_COMMIT", "unknown"),
    "--validation-file",
    validationFile,
    ...(provenanceUrl ? ["--provenance", provenanceUrl] : []),
  ]);
  await rename(
    path.join(publishRoot, "metadata/catalog.json.next"),
    path.join(publishRoot, "metadata/catalog.json"),
  );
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
}
