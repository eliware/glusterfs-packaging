import { createHash } from "node:crypto";
import path from "node:path";
import resolveProvenancePath from "./path-policy.mjs";

export default async function verifyFile({ file, directory, treeRoot, realpath, stat, readFile }) {
  const { filePath } = resolveProvenancePath(file.path, { directory, treeRoot });
  const root = file.path.startsWith("assets/") ? directory : treeRoot;
  const [realRoot, realFile] = await Promise.all([realpath(root), realpath(filePath)]);
  if (realFile !== realRoot && !realFile.startsWith(`${realRoot}${path.sep}`))
    throw new Error(`provenance path escapes its root: ${file.path}`);
  const info = await stat(filePath);
  const digest = createHash("sha256")
    .update(await readFile(filePath))
    .digest("hex");
  if (info.size !== file.size || digest !== file.sha256)
    throw new Error(`provenance hash mismatch: ${file.path}`);
  return digest;
}
