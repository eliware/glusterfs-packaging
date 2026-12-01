import path from "node:path";

export default function createPackageProvenanceWriterArgs({
  root,
  outputDir,
  recordPath,
  payload,
  stagedAssets,
  assets,
  stagedAssetNames,
}) {
  const args = [
    path.join(root, "bin/write-provenance.mjs"),
    "--output-dir",
    outputDir,
    "--record-json",
    recordPath,
    "--tree-root",
    payload,
  ];
  for (const [label, file] of assets)
    args.push("--asset", label, path.join(stagedAssets, path.basename(file)));
  for (const name of stagedAssetNames)
    if (!assets.some(([, file]) => path.basename(file) === name))
      args.push("--asset", name, path.join(stagedAssets, name));
  return args;
}
