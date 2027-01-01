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
  const writeProvenance = (lane, candidate, result, validationFile, smoke2 = []) =>
    writePackage({
      lane,
      candidate,
      result,
      validationFile,
      smoke2,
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
