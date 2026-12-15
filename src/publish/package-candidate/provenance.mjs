import path from "node:path";

export default async function packageProvenanceArgs({
  root,
  candidateRoot,
  packageRoot,
  packageFormat,
  result,
  has,
}) {
  const provenanceArgs = [
    "node",
    [
      path.join(root, "bin/write-package-provenance.mjs"),
      "--output-dir",
      candidateRoot,
      "--package-root",
      packageRoot,
      "--record-json",
      path.join(candidateRoot, ".provenance-record.json"),
      "--format",
      packageFormat,
    ],
  ];
  if (result.build_log && (await has(result.build_log)))
    provenanceArgs[1].push("--asset", "build-log", result.build_log);
  const validationAsset = path.join(candidateRoot, "validation.json");
  if (await has(validationAsset))
    provenanceArgs[1].push("--asset", "package-validation", validationAsset);
  const smoke2Asset = path.join(candidateRoot, "smoke-2.json");
  if (await has(smoke2Asset)) provenanceArgs[1].push("--asset", "package-smoke-2", smoke2Asset);
  return provenanceArgs;
}
