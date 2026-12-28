import path from "node:path";
import updateCandidateValidation from "./record-validation.mjs";
import packageProvenanceArgs from "./provenance.mjs";

export default async function preparePackageCandidate({
  candidateRoot,
  packageRoot,
  packageFormat,
  result,
  root,
  has,
  read,
  write,
  assertRecord,
  markVerified,
}) {
  const validationFile = path.join(candidateRoot, "validation.json");
  await updateCandidateValidation({
    validationFile,
    candidateRoot,
    packageFormat,
    result,
    has,
    read,
    write,
    assertRecord,
    markVerified,
  });
  const provenanceArgs = await packageProvenanceArgs({
    root,
    candidateRoot,
    packageRoot,
    packageFormat,
    result,
    has,
  });
  return { validationFile, provenanceArgs };
}
