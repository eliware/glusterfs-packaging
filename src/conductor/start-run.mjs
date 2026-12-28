import path from "node:path";

export default async function startConductorRun({
  createRunId,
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
  const runId = createRunId();
  const statusDirectory = dryRun ? "" : path.join(stateRoot, "status", runId);
  const conductorStatus = dryRun
    ? {
        localStatus: () => ({ update: async () => {} }),
        start() {},
        stop() {},
      }
    : createConductorStatus({ directory: statusDirectory, runId, log });
  if (!dryRun) {
    await mkdir(statusDirectory, { recursive: true });
    process.env.CONDUCTOR_TRACE_LOG = path.join(statusDirectory, "conductor.trace.jsonl");
    conductorStatus.start();
  }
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
