import { cp, lstat, mkdir, rm, writeFile } from "node:fs/promises";
import copyCandidateRelease from "./filesystem/release.mjs";
import copyOptionalCandidateFile from "./filesystem/optional.mjs";
import copyCandidateProvenance from "./filesystem/provenance.mjs";
import writeCandidateGenerationRecord from "./filesystem/generation-record.mjs";

export default function createCandidateFilesystem({
  candidate,
  generation,
  generationRoot,
  mode,
  provenanceRoot,
  version,
  exists,
  copy = cp,
  inspect = lstat,
  makeDirectory = mkdir,
  remove = rm,
  write = writeFile,
}) {
  const copyOptional = (source, destination) =>
    copyOptionalCandidateFile({
      source,
      destination,
      exists,
      lstat: inspect,
      copy,
      makeDirectory,
    });
  return {
    copyOptional,
    copyProvenance: (target) => copyCandidateProvenance({ provenanceRoot, target, copyOptional }),
    copyRelease: (source, relativeTarget) =>
      copyCandidateRelease({ generationRoot, source, relativeTarget, copy, makeDirectory, remove }),
    writeGenerationRecord: () =>
      writeCandidateGenerationRecord({
        generationRoot,
        candidate,
        generation,
        mode,
        version,
        makeDirectory,
        write,
      }),
  };
}
