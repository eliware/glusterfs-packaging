import { copyFile } from "node:fs/promises";
export default async function copy(source, destination) {
  await copyFile(source, destination);
}
