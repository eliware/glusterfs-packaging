import path from "node:path";
import { cp, lstat, mkdir, rm, writeFile } from "node:fs/promises";
import { default as withMetadataVersion } from "../../metadata/version/with-version.mjs";
import removeMisplacedDebPreview from "./retention/misplaced-deb.mjs";
import removeExpiredPreviewGenerations from "./retention/expired-previews.mjs";

export default function createCandidateFilesystem({
  candidate,
  generation,
  generationRoot,
  mode,
  packageFormat,
  provenanceRoot,
  publishRoot,
  releaseTarget,
  version,
  exists,
}) {
  const generationRecord = path.posix.join(generationRoot, "generation.json");
  const retentionOptions = {
    candidate,
    mode,
    packageFormat,
    publishRoot,
    releaseTarget,
  };
  const copyRelease = async (source, relativeTarget) => {
    const sourceTarget = path.posix.join(generationRoot, relativeTarget);
    await rm(sourceTarget, { recursive: true, force: true });
    await mkdir(path.posix.dirname(sourceTarget), { recursive: true });
    await cp(source, sourceTarget, { recursive: true });
    return sourceTarget;
  };
  const copyOptional = async (source, destination) => {
    if (source && (await exists(source))) {
      await mkdir(path.posix.dirname(destination), { recursive: true });
      const sourceType = await lstat(source);
      await cp(source, destination, { recursive: sourceType.isDirectory() });
    }
  };
  const copyProvenance = async (target) => {
    if (!provenanceRoot) return;
    for (const name of ["provenance.json", "provenance.json.asc", "checksums.sha256"])
      await copyOptional(path.posix.join(provenanceRoot, name), path.posix.join(target, name));
    await copyOptional(
      path.posix.join(provenanceRoot, "assets"),
      path.posix.join(target, "assets"),
    );
  };
  const writeGenerationRecord = async () => {
    await mkdir(generationRoot, { recursive: true });
    await writeFile(
      generationRecord,
      `${JSON.stringify(
        withMetadataVersion({
          schema: 1,
          generation,
          mode,
          candidate,
          version,
          created: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
        }),
        null,
        2,
      )}\n`,
    );
  };
  return {
    copyOptional,
    copyProvenance,
    copyRelease,
    removeMisplacedDebPreview: () => removeMisplacedDebPreview(retentionOptions),
    removeExpiredPreviewGenerations: () => removeExpiredPreviewGenerations(retentionOptions),
    writeGenerationRecord,
  };
}
