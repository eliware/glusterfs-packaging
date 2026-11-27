import { mkdir } from "node:fs/promises";
export default async function ensureDir(directory) {
  await mkdir(directory, { recursive: true });
  return directory;
}
