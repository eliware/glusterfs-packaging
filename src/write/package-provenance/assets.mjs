import path from "node:path";
import validatePackageProvenanceAssets from "./asset-inputs.mjs";

export default async function stagePackageProvenanceAssets({
  outputDir,
  stagedAssets,
  assets,
  list,
  copy,
  pathAccess,
}) {
  assets = validatePackageProvenanceAssets(assets);
  const suppliedNames = new Set(assets.map(([, file]) => path.basename(file)));
  try {
    for (const name of await list(path.join(outputDir, "assets")))
      if (name !== "publication.log" && !suppliedNames.has(name))
        await copy(path.join(outputDir, "assets", name), path.join(stagedAssets, name));
  } catch {
    // Continue when the output directory has no generated assets.
  }
  for (const [, file] of assets) {
    const destination = path.join(stagedAssets, path.basename(file));
    if (
      await pathAccess(destination)
        .then(() => true)
        .catch(() => false)
    )
      throw new Error(`duplicate provenance asset basename: ${path.basename(file)}`);
    await copy(file, destination);
  }
  return await list(stagedAssets);
}
