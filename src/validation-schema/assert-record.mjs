import { CONTAINER_CHECKS, PACKAGE_CHECKS } from "./checks.mjs";
export default function assertValidationRecord(record, { coreField, label }) {
  if (!record || typeof record !== "object")
    throw new Error(`${label} validation record is missing`);
  if (!record.checks || Array.isArray(record.checks))
    throw new Error(`${label} validation checks must be an object`);
  const requiredChecks = coreField === "container_core" ? CONTAINER_CHECKS : PACKAGE_CHECKS;
  for (const check of requiredChecks)
    if (record.checks[check]?.status !== "passed")
      throw new Error(`${label} validation check failed or is missing: ${check}`);
  const distributions = Array.isArray(record.distributions) ? record.distributions : [];
  if (!distributions.length) throw new Error(`${label} validation has no distribution results`);
  if (distributions.some((distribution) => distribution[coreField]?.status !== "passed"))
    throw new Error(`${label} core validation did not pass for every distribution`);
  return record;
}
