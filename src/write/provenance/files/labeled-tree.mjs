import path from "node:path";

export default async function collectLabeledTreeFiles({ directory, prefix, readDir }) {
  const files = [];
  const walk = async (current, labelPrefix) => {
    for (const entry of await readDir(current, { withFileTypes: true })) {
      const file = path.join(current, entry.name);
      const label = `${labelPrefix}/${entry.name}`;
      if (entry.isDirectory()) await walk(file, label);
      else if (entry.isFile()) files.push({ label, file });
      else throw new Error(`provenance tree contains unsupported entry: ${file}`);
    }
  };
  await walk(directory, prefix);
  return files;
}
