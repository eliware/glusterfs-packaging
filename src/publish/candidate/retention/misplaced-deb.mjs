import path from "node:path";
import { readdir, rm } from "node:fs/promises";

export default async function removeMisplacedDebPreview({
  candidate,
  mode,
  packageFormat,
  releaseTarget,
}) {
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
}
