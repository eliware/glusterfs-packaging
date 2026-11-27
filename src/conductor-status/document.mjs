export default function createStatusDocument({ label, stage, runId, updated, status }) {
  return { label, sort_key: `${label}:${stage}`, stage, run_id: runId, updated, ...status };
}
