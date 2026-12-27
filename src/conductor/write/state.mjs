import createPublicState from "../public-state.mjs";
import persistConductorState from "./persist.mjs";

export default async function writeConductorState({
  metadataVersion,
  runId,
  inputs,
  checkpoints,
  results,
  previous,
  dryRun,
  stateFile,
  atomicWrite,
  now = () => new Date(),
}) {
  const next = {
    metadata_version: metadataVersion,
    schema: 1,
    run_id: runId,
    inputs,
    checkpoints,
    runs: [
      ...(previous.runs || []),
      {
        run_id: runId,
        completed_at: now().toISOString(),
        results: results.map((result) =>
          result.status === "fulfilled"
            ? result.value
            : { status: "failed", error: String(result.reason) },
        ),
      },
    ].slice(-30),
  };
  return persistConductorState({
    dryRun,
    stateFile,
    atomicWrite,
    state: createPublicState(next),
  });
}
