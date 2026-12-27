import { readdir as defaultReaddir } from "node:fs/promises";
import path from "node:path";

function isMissing(error) {
  return error.code === "ENOENT";
}

export default async function listCandidateFiles(directory, readdir = defaultReaddir, prefix = "") {
  let items;
  try {
    items = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (isMissing(error)) return [];
    throw error;
  }
  const files = [];
  for (const item of items) {
    const name = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.isDirectory())
      files.push(...(await listCandidateFiles(path.join(directory, item.name), readdir, name)));
    else if (item.isFile()) files.push(name);
    else throw new Error(`candidate directory contains a link or special file: ${name}`);
  }
  return files;
}
