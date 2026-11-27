import { rename, writeFile } from "node:fs/promises";
import stringifyJson from "../../../serialization/stringify-json.mjs";
export default async function writeAtomic(file, value) {
  const temporary = `${file}.tmp`;
  await writeFile(temporary, stringifyJson(value));
  await rename(temporary, file);
}
