import { readFile } from "node:fs/promises";

export default function readSource(path) {
  return readFile(path, "utf8");
}
