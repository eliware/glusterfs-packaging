import { readFile } from "node:fs/promises";
import { default as atomicWrite } from "../../lib/atomic-write.mjs";
import { default as parseJson } from "../../serialization/parse-json.mjs";
import { default as stringifyJson } from "../../serialization/stringify-json.mjs";
import assertMetadataDocument from "../version/assert/document.mjs";
import migrateMetadata from "../migrations/migrate.mjs";
export default async function readMetadata(
  file,
  { label = file, required = [], allowMissing = false } = {},
) {
  try {
    const value = parseJson(await readFile(file, "utf8"), label);
    const migrated = await migrateMetadata(value, label);
    const document = assertMetadataDocument(migrated.document, label, required);
    if (migrated.changed) await atomicWrite(file, stringifyJson(document));
    return document;
  } catch (error) {
    if (allowMissing && error.code === "ENOENT") return null;
    throw error;
  }
}
