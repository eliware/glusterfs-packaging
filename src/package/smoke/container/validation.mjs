export default async function writeContainerSmokeValidation({
  runId,
  resultFile,
  distribution,
  label,
  status,
  detail,
  repositoryDetail,
  provenanceDetail,
  record,
  now,
}) {
  return record({
    runId,
    resultFile,
    distribution,
    label,
    status,
    detail,
    repositoryDetail,
    provenanceDetail,
    generated: now()
      .toISOString()
      .replace(/\.\d{3}Z$/, "Z"),
  });
}
