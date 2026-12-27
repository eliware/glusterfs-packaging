import path from "node:path";
import listCandidateFiles from "./candidate-files.mjs";

function missing(error) {
  return error.code === "ENOENT";
}

export default async function extractCandidateArchive({
  candidateDir,
  entries,
  mkdir,
  readFile,
  writeFile,
  readdir,
}) {
  const expected = new Set(entries.map(({ name }) => name));
  const present = await listCandidateFiles(candidateDir, readdir);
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
