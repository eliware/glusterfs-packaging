# Troubleshooting

- If a storage guard fails, compare the volume source, filesystem, root and markers with [the deployment contract](CLUSTER-BOUNDARIES.md).
- If the build fails, preserve the request ID and exported hashes. Verify process termination before a retry.
- If compilation fails, check RAM usage, Landlock support and the lane marker.
- If verification fails, compare the fingerprint, signed metadata and package hashes. Keep signature checks enabled.
- If a rolling candidate fails, verify the existing stable alias and preserve the last valid preview.
- If publication stops, follow [the recovery procedure](recovery.md). Keep the schedule suspended until GitOps verifies the served generation.
