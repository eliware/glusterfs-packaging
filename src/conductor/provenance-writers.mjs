export default function createLaneProvenanceWriters({
  runId,
  repoRoot,
  run,
  readFile,
  writeFile,
  log,
  packageRepositoryUrl,
  writePackage,
}) {
  const writeProvenance = (lane, candidate, result, validationFile) =>
    writePackage({
      lane,
      candidate,
      result,
      validationFile,
      runId: result.build?.inputs?.job?.run_id ?? runId,
      repoRoot,
      run,
      readFile,
      writeFile,
      log,
      packageRepositoryUrl,
    });
  return { writeProvenance };
}
