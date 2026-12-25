import { createHash } from "node:crypto";
import path from "node:path";

export default async function listCandidateFiles({
  root,
  current = root,
  files = [],
  readdir,
  readFile,
}) {
  for (const entry of await readdir(current, { withFileTypes: true })) {
    const fullPath = path.join(current, entry.name);
    if (entry.isSymbolicLink())
      throw new Error(`candidate contains a symbolic link: ${entry.name}`);
    if (entry.isDirectory())
      await listCandidateFiles({ root, current: fullPath, files, readdir, readFile });
    else if (entry.isFile()) {
      const data = await readFile(fullPath);
      files.push({
        name: path.relative(root, fullPath).split(path.sep).join("/"),
        data,
        sha256: createHash("sha256").update(data).digest("hex"),
      });
    } else throw new Error(`candidate contains a special file: ${entry.name}`);
  }
  return files;
}
