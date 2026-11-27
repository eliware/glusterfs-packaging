import { writeFile } from "node:fs/promises";
import stringifyJson from "./stringify-json.mjs";
export default async function writeJson(file, value, options) {
  await writeFile(file, stringifyJson(value, options));
}
