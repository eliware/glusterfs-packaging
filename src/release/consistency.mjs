export default function findReleaseConsistencyIssues({
  checkpoints = {},
  catalog = {},

  provenanceDocuments = null,
}) {
  const issues = [];
  const packageRecords = Array.isArray(catalog.packages) ? catalog.packages : [];

  const hasProvenance = (url) => !provenanceDocuments || Object.hasOwn(provenanceDocuments, url);
  for (const [lane, checkpoint] of Object.entries(checkpoints)) {
    if (checkpoint?.status !== "published") continue;
    const packageCandidate = checkpoint.package?.candidate_id;
    if (
      !packageCandidate ||
      !packageRecords.some((record) => record.candidate === packageCandidate)
    )
      issues.push(`${lane}: missing catalog package record`);
    if (!checkpoint.package?.provenance) issues.push(`${lane}: missing package provenance`);
    else if (!hasProvenance(checkpoint.package.provenance))
      issues.push(`${lane}: missing package provenance document`);
  }
  return issues;
}
