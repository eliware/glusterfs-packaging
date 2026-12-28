import { createHash } from "node:crypto";
import path from "node:path";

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
    if (entry.isSymbolicLink())
      throw new Error(`candidate contains a symbolic link: ${entry.name}`);
    if (entry.isDirectory())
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
    else if (entry.isFile()) {
      const info = await stat(path.join(current, entry.name));
      if (state.totalBytes + info.size > maximumBytes)
        throw new Error("candidate output exceeds the 1 GiB size limit");
      const data = await readFile(fullPath);
      if (state.totalBytes + data.length > maximumBytes)
        throw new Error("candidate output exceeds the 1 GiB size limit");
      state.totalBytes += data.length;
      files.push({
        name: path.relative(root, fullPath).split(path.sep).join("/"),
        data,
        sha256: createHash("sha256").update(data).digest("hex"),
      });
    } else throw new Error(`candidate contains a special file: ${entry.name}`);
  }
  return files;
}
