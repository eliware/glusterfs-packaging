# Logs and diagnostics

The conductor stores private status in `<CONDUCTOR_STATE_ROOT>/status/<run-id>/` during a wet run.
Inspect `conductor.trace.jsonl` before cleanup removes the status directory.
Keep logs and candidate workspaces outside the public repository.
Use the run ID, lane, request ID and `attempt` to correlate local builds with checkpoints.
Check the source commit and conductor digest before accepting output.
Redact credentials, private paths and webhook URLs before sharing diagnostics.
