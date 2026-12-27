import writeContainerSmokeResult from "./result.mjs";

export default async function recordContainerSmokeRun({
  code,
  stdout,
  stderr,
  runId,
  resultFile,
  distribution,
  label,
  repositoryDetail,
  provenanceDetail,
  write,
  log,
  setExitCode,
  now = () => new Date(),
}) {
  const exitCode = code ?? 1;
  const status = exitCode === 0 ? "passed" : "failed";
  const detail = `${stdout}${stderr}`.trim().split(/\r?\n/).slice(-3).join("; ") || "no detail";
  const validation = await writeContainerSmokeResult({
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
    write,
  });
  log(JSON.stringify(validation, null, 2));
  if (exitCode !== 0) setExitCode(exitCode);
  return validation;
}
