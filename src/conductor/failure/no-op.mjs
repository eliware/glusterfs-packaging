export default async function handleNoOpRun({ error, log, notifyConductor }) {
  log("NOOP", "all package and image checkpoints are current; repository left unchanged");
  await notifyConductor({
    title: "Conductor no-op completed",
    description: "No upstream or build inputs changed; no artifacts were rebuilt.",
    status: "success",
    fields: [{ name: "Run", value: error.runId }],
  });
  log("run result", `run=${error.runId} no-op=true`);
  process.exitCode = 0;
  return { completedNoOp: true };
}
