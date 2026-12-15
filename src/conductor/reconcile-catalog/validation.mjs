export default function createCatalogValidation({ validations, metadataVersion }) {
  const distributions = Array.from(
    new Map(
      validations
        .flatMap((validation) => validation.distributions || [])
        .map((distribution) => [distribution.id, distribution]),
    ).values(),
  );
  const passed = validations.every(
    (validation) =>
      validation.repository_integrity?.status === "passed" &&
      validation.provenance_verification?.status === "passed" &&
      (validation.distributions || []).every(
        (distribution) => distribution.package_core?.status === "passed",
      ),
  );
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
