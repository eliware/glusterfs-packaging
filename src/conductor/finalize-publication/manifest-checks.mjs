export default function checkManifest({
  manifestText,
  indexText,
  catalogText,
  generation,
  digest,
}) {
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
  return { manifest, indexedEntries, indexedFiles, records };
}
