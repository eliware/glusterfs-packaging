import path from "node:path";
import { cp, lstat, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { withMetadataVersion } from "../../metadata/version.mjs";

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
  const removeMisplacedDebPreview = async () => {
    if (mode !== "preview" || packageFormat !== "deb") return;
    const misplaced = releaseTarget(path.posix.join("el10/x86_64/previews", candidate));
    try {
      const contents = await readdir(misplaced);
      const allowed = new Set(["metadata.json"]);
      if (contents.length && contents.every((name) => allowed.has(name)))
        await rm(misplaced, { recursive: true, force: true });
      else if (contents.length)
        throw new Error(`unexpected files in misplaced DEB preview: ${misplaced}`);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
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
  const removeExpiredPreviewGenerations = async () => {
    if (mode !== "preview") return;
    const previewRoot = releaseTarget("el10/x86_64/previews");
    await mkdir(previewRoot, { recursive: true });
    const names = (await readdir(previewRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
      .map((entry) => entry.name)
      .filter((name) => /^epel10-rolling-\d{4}\.\d{2}\.\d{2}-[0-9a-f]+$/.test(name))
      .sort()
      .reverse();
    for (const name of names.slice(30)) {
      await rm(path.posix.join(previewRoot, name), { recursive: true, force: true });
      for (const generationName of await readdir(path.posix.join(publishRoot, ".generations"))) {
        const generationDir = path.posix.join(publishRoot, ".generations", generationName);
        try {
          const record = JSON.parse(
            await readFile(path.posix.join(generationDir, "generation.json"), "utf8"),
          );
          if (record.mode === "preview" && record.candidate === name)
            await rm(generationDir, { recursive: true, force: true });
        } catch {
          // Ignore incomplete or removed generation records.
        }
      }
    }
  };
  return {
    copyOptional,
    copyProvenance,
    copyRelease,
    removeExpiredPreviewGenerations,
    removeMisplacedDebPreview,
    writeGenerationRecord,
  };
}
