export default function validatePackageProvenanceAssets(assets) {
  if (!Array.isArray(assets)) throw new Error("--asset requires LABEL FILE");
  for (const asset of assets)
    if (!Array.isArray(asset) || asset.length !== 2 || !asset[0] || !asset[1])
      throw new Error("--asset requires LABEL FILE");
  return assets;
}
