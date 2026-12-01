import { writeFile } from "node:fs/promises";
import { withMetadataVersion } from "../metadata/version.mjs";

export default async function writePackageSmokeValidation({
  record,
  resultFile,
  write = writeFile,
}) {
  const validation = withMetadataVersion(record);
  if (resultFile) await write(resultFile, `${JSON.stringify(validation, null, 2)}\n`);
  return validation;
}
