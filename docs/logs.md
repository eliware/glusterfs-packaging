# Logs and diagnostics

The conductor stores private status under CONDUCTOR_STATE_ROOT/status/<run>.
Keep logs and candidate workspaces outside the public repository.
Use the run ID, lane, request ID and `attempt` to correlate local builds with checkpoints.
Check the source commit and conductor digest before accepting output.
Redact credentials, private paths and webhook URLs before sharing diagnostics.
