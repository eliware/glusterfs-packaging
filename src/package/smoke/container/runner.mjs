export default async function recordContainerSmokeRun({
  code,
  stdout,
  stderr,
  validation: smokeValidation,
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
  const validation = await writeContainerSmokeValidation({
    runId,
    resultFile,
    distribution,
    label,
    status,
    detail,
    repositoryDetail,
    provenanceDetail,
    record,
    smokeValidation,
    now,
  });
  log(JSON.stringify(validation, null, 2));
  if (exitCode !== 0) setExitCode(exitCode);
  return validation;
}
import createContainerSmokeResult from "./result.mjs";
import writeContainerSmokeValidation from "./validation.mjs";
