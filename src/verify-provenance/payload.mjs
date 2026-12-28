import { createHash } from "node:crypto";
import path from "node:path";
import resolveProvenancePath from "./path-policy.mjs";

export default async function verifyProvenancePayload({
  directory,
  treeRoot,
  provenance,
  expected,
  checksums,
  readFile,
  stat,
  realpath,
}) {
  const provenanceFiles = provenance.files || [];
  const listedPaths = new Set(provenanceFiles.map((file) => file.path));
  if (listedPaths.size !== provenanceFiles.length)
    throw new Error("provenance contains duplicate file paths");
  for (const file of expected.keys())
    if (
      !listedPaths.has(file) ||
      resolveProvenancePath(file, { directory, treeRoot }).relativePath !== file
    )
      throw new Error(`checksum manifest contains unlisted file: ${file}`);
  for (const file of provenanceFiles) {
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
    if (expected.get(file.path) !== digest)
      throw new Error(`checksum manifest mismatch: ${file.path}`);
  }
  const checksumHash = createHash("sha256").update(checksums).digest("hex");
  if (checksumHash !== provenance.checksums_sha256)
    throw new Error("checksum manifest digest does not match provenance");
}
