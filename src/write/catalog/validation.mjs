import { default as assertValidationRecord } from "../../validation-schema/assert-record.mjs";

export default async function loadCatalogValidations({
  args,
  read,
  validate = assertValidationRecord,
}) {
  let validation = null;
  if (args.get("validation-file"))
    validation = JSON.parse(await read(args.get("validation-file"), "utf8"));
  let containerValidation = null;
  if (args.get("container-validation-file"))
    containerValidation = JSON.parse(await read(args.get("container-validation-file"), "utf8"));
  if (validation) validate(validation, { coreField: "package_core", label: "package" });
  if (containerValidation)
    validate(containerValidation, { coreField: "container_core", label: "container" });
  return { validation, containerValidation };
}
