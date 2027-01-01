import { readFile } from "node:fs/promises";
import { default as parseJson } from "../../serialization/parse-json.mjs";
import assertMetadataDocument from "../version/assert/document.mjs";
export default async function readMetadata(
  file,
  { label = file, required = [], allowMissing = false } = {},
) {
  try {
    const value = parseJson(await readFile(file, "utf8"), label);
    return assertMetadataDocument(value, label, required);
  } catch (error) {
    if (allowMissing && error.code === "ENOENT") return null;
    throw error;
  }
}
