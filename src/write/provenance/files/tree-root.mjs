import path from "node:path";

export default async function collectTreeRootFiles({ directory, readDir }) {
  const files = [];
  const walk = async (current, prefix = "") => {
    for (const entry of await readDir(current, { withFileTypes: true })) {
      const file = path.join(current, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(file, relative);
      else if (entry.isFile()) files.push({ label: relative, publicPath: relative, file });
      else throw new Error(`provenance tree contains unsupported entry: ${file}`);
    }
  };
  await walk(directory);
  return files;
}
