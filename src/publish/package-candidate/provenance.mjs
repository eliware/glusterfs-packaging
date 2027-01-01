import path from "node:path";

export default async function packageProvenanceArgs({
  root,
  candidateRoot,
  packageRoot,
  packageFormat,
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
  return provenanceArgs;
}
