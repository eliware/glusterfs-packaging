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
  record,
  log,
  setExitCode,
  now = () => new Date(),
}) {
  const { exitCode, status, detail } = createContainerSmokeResult({ code, stdout, stderr });
  const validation = await record({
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
  log(JSON.stringify(validation, null, 2));
  if (exitCode !== 0) setExitCode(exitCode);
  return validation;
}
import createContainerSmokeResult from "./result.mjs";
