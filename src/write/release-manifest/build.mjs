import path from "node:path";

export default async function buildReleaseManifest({
  root,
  generation,
  readFile,
  readMetadata,
  createHash,
  now,
}) {
  const indexFile = path.join(root, "metadata/repository-index.json");
  const catalogFile = path.join(root, "metadata/catalog.json");
  const [indexText, catalogText] = await Promise.all([
    readFile(indexFile, "utf8"),
    readFile(catalogFile, "utf8"),
  ]);
  const sha256 = (value) => createHash("sha256").update(value).digest("hex");
  const index = await readMetadata(indexFile, { required: ["schema"] });
  const catalog = await readMetadata(catalogFile, { required: ["schema"] });
  const artifacts = Object.values(index.directories || {})
    .flatMap((directory) => directory.entries || [])
    .filter((entry) => entry.type === "file")
    .map((entry) => ({
      path: entry.href,
      size: entry.size,
      modified: entry.modified,
      sha256: entry.sha256,
      ...(entry.package ? { package: entry.package } : {}),
    }));
  const manifest = {
    schema: 1,
    generation,
    generated: now()
      .toISOString()
      .replace(/\.\d{3}Z$/, "Z"),
    catalog_sha256: sha256(catalogText),
    repository_index_sha256: sha256(indexText),
    artifacts,
    images: catalog.images || [],
  };
  return manifest;
}
