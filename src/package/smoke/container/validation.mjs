export default async function writeContainerSmokeValidation({
  runId,
  resultFile,
  distribution,
  label,
  status,
  detail,
  repositoryDetail,
  provenanceDetail,
  smokeValidation,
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
    smokeValidation,
    generated: now()
      .toISOString()
      .replace(/\.\d{3}Z$/, "Z"),
  });
}
