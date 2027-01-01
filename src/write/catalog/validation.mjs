import { default as assertValidationRecord } from "../../validation-schema/assert-record.mjs";

export default async function loadCatalogValidations({
  args,
  read,
  validate = assertValidationRecord,
}) {
  let validation = null;
  if (args.get("validation-file"))
    validation = JSON.parse(await read(args.get("validation-file"), "utf8"));
  if (validation) validate(validation, { coreField: "package_core", label: "package" });
  return { validation };
}
