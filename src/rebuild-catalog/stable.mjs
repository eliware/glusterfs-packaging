import path from "node:path";
const newest = (records) =>
  [...records].sort((left, right) =>
    String(right.built || right.generated).localeCompare(String(left.built || left.generated)),
  )[0] || null;
export default async function selectCatalogStable({
  generation,
  previousCatalog,
  root,
  readMetadata,
  stablePackages,
}) {
  const activeGeneration =
    generation ||
    previousCatalog?.active_generation ||
    (
      await readMetadata(path.join(root, "metadata/active-generation.json"), {
        allowMissing: true,
      })
    )?.generation ||
    null;
  return { activeGeneration, stable: newest(stablePackages) || {} };
}
