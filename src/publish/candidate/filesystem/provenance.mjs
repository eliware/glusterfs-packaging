import path from "node:path";

export default async function copyCandidateProvenance({ provenanceRoot, target, copyOptional }) {
  if (!provenanceRoot) return;
  for (const name of ["provenance.json", "provenance.json.asc", "checksums.sha256"])
    await copyOptional(path.posix.join(provenanceRoot, name), path.posix.join(target, name));
  await copyOptional(path.posix.join(provenanceRoot, "assets"), path.posix.join(target, "assets"));
}
