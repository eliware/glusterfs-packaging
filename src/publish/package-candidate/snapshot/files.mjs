import assert from "node:assert/strict";
import { lstat, readdir, readFile } from "node:fs/promises";
import list from "../../../conductor/workflow/candidate-files.mjs";
export default async function loadFiles(root) {
  assert((await lstat(root)).isDirectory());
  const stat = async (file) => {
    const info = await lstat(file);
    assert.equal(info.nlink, 1, "Candidate contains a hard link");
    return info;
  };
  const entries = await list({ root, readdir, readFile, stat });
  return new Map(entries.map((file) => [file.name, file]));
}
