import path from "node:path";
import collectLabeledTreeFiles from "./files/labeled-tree.mjs";
import collectTreeRootFiles from "./files/tree-root.mjs";

export default async function collectProvenanceFiles({
  outputDir,
  assets,
  trees,
  treeRoots,
  createDir,
  copy,
  readFile,
  readDir,
  stat,
  createHash,
}) {
  const files = [];
  const hashFile = async (file) => {
    const hash = createHash("sha256");
    const contents = await readFile(file);
    hash.update(contents);
    return { sha256: hash.digest("hex"), size: contents.byteLength };
  };
  const addFile = async (label, file, publicPath = label) => {
    const info = await stat(file);
    if (!info.isFile()) throw new Error(`${label} is not a file: ${file}`);
    files.push({ label, path: publicPath, ...(await hashFile(file)) });
  };
  for (const [label, file] of assets) {
    if (!label || !file) throw new Error("--asset requires LABEL FILE");
    const destination = path.join(outputDir, "assets", path.basename(file));
    await createDir(path.dirname(destination), { recursive: true });
    await copy(file, destination);
    await addFile(label, destination, `assets/${path.basename(file)}`);
  }
  for (const [label, directory] of trees) {
    if (!label || !directory) throw new Error("--tree requires LABEL DIRECTORY");
    for (const entry of await collectLabeledTreeFiles({ directory, prefix: label, readDir }))
      await addFile(entry.label, entry.file);
  }
  for (const directory of treeRoots)
    for (const entry of await collectTreeRootFiles({ directory, readDir }))
      await addFile(entry.label, entry.file, entry.publicPath);
  return files.sort((left, right) => left.path.localeCompare(right.path));
}
