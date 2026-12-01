import path from "node:path";
import { mkdir, readFile, readdir, rm } from "node:fs/promises";

export default function createCandidateRetention({
  candidate,
  mode,
  packageFormat,
  publishRoot,
  releaseTarget,
}) {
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
  return { removeMisplacedDebPreview, removeExpiredPreviewGenerations };
}
