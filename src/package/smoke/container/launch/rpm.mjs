import recordRpmContainerSmokeRun from "../rpm-runner.mjs";

export default function recordRpmSmokeOutput({
  core,
  runId,
  resultFile,
  distribution,
  write,
  log,
  setExitCode,
}) {
  return recordRpmContainerSmokeRun({
    ...core,
    runId,
    resultFile,
    distribution,
    write,
    log,
    setExitCode,
  });
}
