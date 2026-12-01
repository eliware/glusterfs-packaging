import path from "node:path";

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
  const walk = async (directory, prefix) => {
    for (const entry of await readDir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(file, `${prefix}/${entry.name}`);
      else if (entry.isFile()) await addFile(`${prefix}/${entry.name}`, file);
      else throw new Error(`provenance tree contains unsupported entry: ${file}`);
    }
  };
  const walkRoot = async (directory, prefix = "") => {
    for (const entry of await readDir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walkRoot(file, relative);
      else if (entry.isFile()) await addFile(relative, file, relative);
      else throw new Error(`provenance tree contains unsupported entry: ${file}`);
    }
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
    await walk(directory, label);
  }
  for (const directory of treeRoots) await walkRoot(directory);
  return files.sort((left, right) => left.path.localeCompare(right.path));
}
