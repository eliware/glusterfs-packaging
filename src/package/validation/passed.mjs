import assertValidationRecord from "../../validation-schema/assert-record.mjs";

export default function packageSmoke2Passed(record, target) {
  if (record?.target_os !== target || record.validation?.stage !== "smoke-2") return false;
  try {
    assertValidationRecord(record.validation, { coreField: "package_core", label: "Smoke-2" });
    return record.validation.distributions.some(
      (distribution) =>
        distribution.id === target && distribution.package_core?.status === "passed",
    );
  } catch {
    return false;
  }
}
