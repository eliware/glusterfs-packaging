import { readdir as defaultReaddir } from "node:fs/promises";
import path from "node:path";

function missing(error) {
  return error.code === "ENOENT";
}

async function existingFiles(directory, readdir, prefix = "") {
  let items;
  try {
    items = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (missing(error)) return [];
    throw error;
  }
  const files = [];
  for (const item of items) {
    const name = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.isDirectory())
      files.push(...(await existingFiles(path.join(directory, item.name), readdir, name)));
    else if (item.isFile()) files.push(name);
    else throw new Error(`candidate directory contains a link or special file: ${name}`);
  }
  return files;
}

export default async function extractCandidateArchive({
  candidateDir,
  entries,
  mkdir,
  readFile,
  writeFile,
  readdir = defaultReaddir,
}) {
  const expected = new Set(entries.map(({ name }) => name));
  const present = await existingFiles(candidateDir, readdir);
  for (const name of present)
    if (name !== "validation.json" && !expected.has(name))
      throw new Error(`candidate directory contains an unverified file: ${name}`);
  for (const entry of entries) {
    const destination = path.join(candidateDir, ...entry.name.split("/"));
    const parent = path.dirname(destination);
    await mkdir(parent, { recursive: true });
    let existing;
    try {
      existing = await readFile(destination);
    } catch (error) {
      if (!missing(error)) throw error;
      await writeFile(destination, entry.data, { flag: "wx", mode: 0o600 });
      continue;
    }
    const bytes = Buffer.isBuffer(existing) ? existing : Buffer.from(existing);
    if (!bytes.equals(entry.data))
      throw new Error(`candidate file does not match the verified bundle: ${entry.name}`);
  }
}
