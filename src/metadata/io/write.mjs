import { writeFile } from "node:fs/promises";
import { default as atomicWrite } from "../../lib/atomic-write.mjs";
import { default as stringifyJson } from "../../serialization/stringify-json.mjs";
import assertMetadataDocument from "../version/assert/document.mjs";
import withMetadataVersion from "../version/with-version.mjs";
export default async function writeMetadata(file, value, { atomic = false, required = [] } = {}) {
  const document = assertMetadataDocument(withMetadataVersion(value), file, required);
  const contents = stringifyJson(document);
  if (atomic) await atomicWrite(file, contents);
  else await writeFile(file, contents);
  return document;
}
