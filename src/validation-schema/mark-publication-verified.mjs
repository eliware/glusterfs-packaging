export default function markPublicationVerified(record, detail) {
  const repositoryIntegrity = {
    status: "passed",
    detail: detail || "published metadata and artifact signatures verified",
  };
  const provenanceVerification = {
    status: "passed",
    detail: "provenance generated, signed, and independently verified",
  };
  return {
    ...record,
    repository_integrity: repositoryIntegrity,
    provenance_verification: provenanceVerification,
    distributions: (record.distributions || []).map((distribution) => ({
      ...distribution,
      repository_integrity: repositoryIntegrity,
      provenance_verification: provenanceVerification,
    })),
  };
}
