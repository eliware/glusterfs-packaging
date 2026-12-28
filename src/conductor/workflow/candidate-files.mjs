import path from "node:path";
import { createHash } from "node:crypto";
import validateCandidateArchiveEntry from "../candidate-archive/policy.mjs";

export default async function listCandidateFiles({
  root,
  current = root,
  files = [],
  state = { totalBytes: 0 },
  maximumBytes = 1024 ** 3,
  maximumEntries = 10_000,
  maximumDepth = 32,
  depth = 0,
  readdir,
  stat,
  readFile,
}) {
  if (depth > maximumDepth) throw new Error("candidate output exceeds the directory depth limit");
  for (const entry of await readdir(current, { withFileTypes: true })) {
    state.totalEntries = (state.totalEntries || 0) + 1;
    if (state.totalEntries > maximumEntries)
      throw new Error("candidate output exceeds the file count limit");
    const fullPath = path.join(current, entry.name);
    const name = path.relative(root, fullPath).split(path.sep).join("/");
    if (entry.isSymbolicLink())
      validateCandidateArchiveEntry({ name, type: "link", maximumBytes, scope: "output" });
    if (entry.isDirectory()) {
      validateCandidateArchiveEntry({ name, type: "directory", maximumBytes, scope: "output" });
      await listCandidateFiles({
        root,
        current: fullPath,
        files,
        state,
        maximumBytes,
        maximumEntries,
        maximumDepth,
        depth: depth + 1,
        readdir,
        stat,
        readFile,
      });
    } else if (entry.isFile()) {
      const info = await stat(fullPath);
      validateCandidateArchiveEntry({
        name,
        type: "file",
        size: info.size,
        totalBytes: state.totalBytes,
        maximumBytes,
        scope: "output",
      });
      const data = await readFile(fullPath);
      validateCandidateArchiveEntry({
        name,
        type: "file",
        size: data.length,
        totalBytes: state.totalBytes,
        maximumBytes,
        scope: "output",
      });
      state.totalBytes += data.length;
      files.push({ name, data, sha256: createHash("sha256").update(data).digest("hex") });
    } else validateCandidateArchiveEntry({ name, type: "special", maximumBytes, scope: "output" });
  }
  return files;
}
