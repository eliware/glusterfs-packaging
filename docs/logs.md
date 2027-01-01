# Logs and diagnostics

The conductor stores private status under CONDUCTOR_STATE_ROOT/status/<run>.
Keep logs and candidate workspaces outside the public repository.
Use the run ID, lane, request ID and `attempt` to correlate Job events with checkpoints.
Check the source commit and Pod identity before accepting output.
Redact credentials, private paths and webhook URLs before sharing diagnostics.
