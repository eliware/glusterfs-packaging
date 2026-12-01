import { writeFile } from "node:fs/promises";
import createPackageSmokeValidationRecord from "./smoke/validation-record.mjs";

export default async function writePackageSmokeValidation({
  record,
  resultFile,
  write = writeFile,
}) {
  const validation = createPackageSmokeValidationRecord(record);
  if (resultFile) await write(resultFile, `${JSON.stringify(validation, null, 2)}\n`);
  return validation;
}
