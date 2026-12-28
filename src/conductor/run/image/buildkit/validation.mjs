import assertValidationRecord from "../../../../validation-schema/assert-record.mjs";

const distributionIds = {
  "centos-stream": "centos-stream-10",
  rocky: "rocky-10",
  alma: "almalinux-10",
  oracle: "oracle-linux-10",
  debian: "debian-bookworm",
  ubuntu: "ubuntu-noble",
};

export default function validateImageSmoke({ validation, runId, lane, distribution, identity }) {
  assertValidationRecord(validation, {
    coreField: "container_core",
    label: `${lane.id}/${distribution} Smoke-3`,
  });
  if (
    validation.run_id !== runId ||
    validation.distributions?.length !== 1 ||
    validation.distributions[0]?.id !== (distributionIds[distribution] || distribution)
  )
    throw new Error(`${lane.id}/${distribution} Smoke-3 validation does not match its target`);
  validation.smoke_identity = identity;
  return validation;
}
