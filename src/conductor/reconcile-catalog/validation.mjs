import assertValidationRecord from "../../validation-schema/assert-record.mjs";

const requiredDistributions = [
  "centos-stream-10",
  "rocky-10",
  "almalinux-10",
  "oracle-linux-10",
  "debian-bookworm",
  "ubuntu-noble",
];

export default function createCatalogValidation({ validations, metadataVersion }) {
  const distributions = Array.from(
    new Map(
      validations
        .flatMap((validation) => validation.distributions || [])
        .map((distribution) => [distribution.id, distribution]),
    ).values(),
  );
  const passed =
    validations.length > 0 &&
    requiredDistributions.every((id) =>
      distributions.some((distribution) => distribution.id === id),
    ) &&
    validations.every((validation) => {
      try {
        assertValidationRecord(validation, { coreField: "package_core", label: "package" });
        return (
          validation.repository_integrity?.status === "passed" &&
          validation.provenance_verification?.status === "passed"
        );
      } catch {
        return false;
      }
    });
  return {
    metadata_version: metadataVersion,
    generated: new Date().toISOString(),
    package_format: "multi-platform",
    repository_integrity: {
      status: passed ? "passed" : "failed",
      detail: "stable RPM and DEB repository validations reconciled",
    },
    provenance_verification: {
      status: passed ? "passed" : "failed",
      detail: "stable RPM and DEB provenance validations reconciled",
    },
    distributions,
  };
}
