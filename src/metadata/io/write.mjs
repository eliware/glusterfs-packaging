import { writeFile } from "node:fs/promises";
import { atomicWrite } from "../../lib.mjs";
import { stringifyJson } from "../../serialization.mjs";
import assertMetadataDocument from "../version/assert/document.mjs";
import withMetadataVersion from "../version/with-version.mjs";
export default async function writeMetadata(file, value, { atomic = false, required = [] } = {}) {
  const document = assertMetadataDocument(withMetadataVersion(value), file, required);
  const contents = stringifyJson(document);
  if (atomic) await atomicWrite(file, contents);
  else await writeFile(file, contents);
  return document;
}
