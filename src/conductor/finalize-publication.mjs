import { createHash } from "node:crypto";
import generationDirectory from "../repository-index/generation.mjs";
import path from "node:path";

const digest = (value) => createHash("sha256").update(value).digest("hex");

export default async function finalizePublication({
  publicationRoot,
  generation,
  processEnv,
  generateIndex,
  writeManifest,
  executeInteractive,
  read,
  readDir,
  inspect,
  remove,
  signal,
  log,
}) {
  if (!publicationRoot || !generation)
    throw new Error("final repository signing requires a root and generation");
  const manifestFile = path.join(publicationRoot, "metadata/release-manifest.json");
  const signatureFile = `${manifestFile}.asc`;
  await remove(signatureFile, { force: true });
  if (signal.aborted) throw signal.reason || new Error("Conductor run was cancelled");
  await generateIndex(publicationRoot);
  if (signal.aborted) throw signal.reason || new Error("Conductor run was cancelled");
  await writeManifest(publicationRoot, generation, {
    environment: processEnv,
    readEnv: (name, fallback = "") => processEnv[name] || fallback,
    executeInteractive,
    log,
    warn: log,
  });
  if (signal.aborted) throw signal.reason || new Error("Conductor run was cancelled");
  await executeInteractive("gpg", ["--batch", "--verify", signatureFile, manifestFile], {
    env: processEnv,
    signal,
    silent: true,
  });
  const manifestText = await read(manifestFile, "utf8");
  const catalogText = await read(path.join(publicationRoot, "metadata/catalog.json"), "utf8");
  const indexText = await read(
    path.join(publicationRoot, "metadata/repository-index.json"),
    "utf8",
  );
  const manifest = JSON.parse(manifestText);
  const index = JSON.parse(indexText);
  if (manifest.generation !== generation) throw new Error("release manifest generation changed");
  if (manifest.catalog_sha256 !== digest(catalogText))
    throw new Error("release manifest catalog hash does not match the final catalog");
  if (manifest.repository_index_sha256 !== digest(indexText))
    throw new Error("release manifest index hash does not match the final repository index");
  const indexedEntries = Object.values(index.directories || {}).flatMap(
    (directory) => directory.entries || [],
  );
  if (indexedEntries.some((entry) => !["file", "directory"].includes(entry.type)))
    throw new Error("repository index contains an unsupported entry type");
  const indexedFiles = indexedEntries.filter((entry) => entry.type === "file");
  if (!Array.isArray(manifest.artifacts))
    throw new Error("release manifest artifact list is invalid");
  const records = new Map(manifest.artifacts.map((artifact) => [artifact.path, artifact]));
  if (records.size !== manifest.artifacts.length)
    throw new Error("release manifest artifact list is invalid");
  if (records.size !== indexedFiles.length)
    throw new Error("release manifest artifact list does not match the final repository index");
  const root = path.resolve(publicationRoot);
  const ignored = new Set([
    ".generations",
    "publication.lock",
    "repository-index.json",
    "repository-index.json.asc",
    "release-manifest.json",
    "release-manifest.json.asc",
  ]);
  const indexedPaths = new Set(indexedFiles.map(({ href }) => href));
  const indexedDirectories = new Set(
    indexedEntries.filter((entry) => entry.type === "directory").map(({ href }) => href),
  );
  const actualPaths = new Set();
  const actualDirectories = new Set();
  const walk = async (directory, components = []) => {
    for (const entry of await readDir(directory, { withFileTypes: true })) {
      if (ignored.has(entry.name) || entry.name.startsWith(".")) continue;
      const file = path.join(directory, entry.name);
      let info = await inspect(file);
      if (info.isSymbolicLink()) info = await generationDirectory(root, file, inspect);
      if (info.isDirectory()) {
        actualDirectories.add(`/${[...components, entry.name].map(encodeURIComponent).join("/")}/`);
        await walk(file, [...components, entry.name]);
      } else if (info.isFile()) {
        actualPaths.add(`/${[...components, entry.name].map(encodeURIComponent).join("/")}`);
      } else {
        throw new Error(`publication path is not a regular file or directory: ${file}`);
      }
    }
  };
  await walk(root);
  for (const entry of indexedEntries) {
    let relative;
    try {
      relative = decodeURIComponent(entry.href || "").replace(/^\/+/, "");
    } catch (error) {
      throw new Error(`repository index path is invalid: ${entry.href}`, { cause: error });
    }
    const file = path.resolve(root, relative);
    const fromRoot = path.relative(root, file);
    if (!relative || fromRoot === ".." || fromRoot.startsWith(`..${path.sep}`))
      throw new Error(`repository index path escapes the publication root: ${entry.href}`);
    if (entry.type === "directory") continue;
    const info = await inspect(file);
    const bytes = await read(file);
    const hash = digest(bytes);
    const artifact = records.get(entry.href);
    if (!artifact || info.size !== entry.size || hash !== entry.sha256)
      throw new Error(`repository index artifact does not match the final file: ${entry.href}`);
    if (artifact.size !== info.size || artifact.sha256 !== hash)
      throw new Error(`release manifest artifact does not match the final file: ${entry.href}`);
  }
  if (
    actualPaths.size !== indexedPaths.size ||
    [...actualPaths].some((file) => !indexedPaths.has(file)) ||
    actualDirectories.size !== indexedDirectories.size ||
    [...actualDirectories].some((directory) => !indexedDirectories.has(directory))
  )
    throw new Error("repository index does not cover every publication file");
  return { manifest, artifactCount: indexedFiles.length };
}
