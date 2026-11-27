import path from "node:path";

export default async function startConductorRun({
  compactTimestamp,
  randomUUID,
  stateRoot,
  mkdir,
  createConductorStatus,
  log,
  dryRun,
  readFile,
  readMetadata,
  stateFile,
  metadataVersion,
  assertMetadataVersion,
}) {
  const runId = `${compactTimestamp()}-${randomUUID().slice(0, 8)}`;
  const statusDirectory = path.join(stateRoot, "status", runId);
  await mkdir(statusDirectory, { recursive: true });
  process.env.CONDUCTOR_TRACE_LOG = path.join(statusDirectory, "conductor.trace.jsonl");
  const conductorStatus = createConductorStatus({ directory: statusDirectory, runId, log });
  conductorStatus.start();
  log(`run ${runId} started`, dryRun ? "(dry-run)" : "");
  const readJson = async (file, fallback) => {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch {
      return fallback;
    }
  };
  const previous =
    (await readMetadata(stateFile, { allowMissing: true })) ||
    assertMetadataVersion(
      { metadata_version: metadataVersion, schema: 1, checkpoints: {}, runs: [] },
      stateFile,
    );
  return {
    runId,
    statusDirectory,
    conductorStatus,
    localStatus: conductorStatus.localStatus,
    readJson,
    previous,
  };
}
