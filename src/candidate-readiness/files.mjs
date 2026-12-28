import crypto from "node:crypto";
import path from "node:path";
import { readFile as defaultReadFile, readdir as defaultReadDir } from "node:fs/promises";

const ignored = new Set([".candidate-manifest.json", ".candidate-ready.json"]);

export default async function listCandidateReadinessFiles(
  root,
  { readFile = defaultReadFile, readdir = defaultReadDir } = {},
) {
  async function walk(current, output = []) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      if (ignored.has(entry.name)) continue;
      const file = path.posix.join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(file, output);
        continue;
      }
      if (!entry.isFile()) throw new Error(`candidate contains unsupported entry: ${file}`);
      const relative = path.posix.relative(root, file).split(path.posix.sep).join("/");
      const contents = await readFile(file);
      output.push({
        path: relative,
        bytes: contents.byteLength,
        sha256: crypto.createHash("sha256").update(contents).digest("hex"),
      });
    }
    return output.sort((left, right) => left.path.localeCompare(right.path));
  }
  return walk(root);
}
