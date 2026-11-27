import { readFile } from "node:fs/promises";
import parseJson from "./parse-json.mjs";
export default async function readJson(file, label = file) {
  return parseJson(await readFile(file, "utf8"), label);
}
