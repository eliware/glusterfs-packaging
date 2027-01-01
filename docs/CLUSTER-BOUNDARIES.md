# Kubernetes configuration

GitOps supplies the conductor image, `ServiceAccount`, Lease permissions and schedule.
Run the conductor as UID 10001. Grant access to the Job API, Pod logs and the correct shared paths.

## Build Jobs

Use namespace glusterfs-build and `ServiceAccount` glusterfs-builder.
Attach glusterfs-builds at /lane with the lane ID as the subpath.
Prepare epel10-stable and epel10-rolling with matching .lane files. Write the lane ID without a trailing newline.

Attach `glusterfs-build-exchange` at `/input` (read-only) and `/exchange` (writable).
Use separate input and output subdirectories under `workspaces/<run>/package-<request>-<attempt>`.
The request and writer files link each `attempt` to the expected Job and Pod.

Keep the builder root read-only. Use UID and GID 10001. Drop all capabilities.
Use the same 2 GiB memory volume for /workspace, /tmp and /var/tmp.

Set GLUSTER_EXPECTED_SOURCE from trusted deployment configuration.
The conductor verifies the shared workspaces and results. Builders verify all three volume roots against the exact Gluster source.
Reject nested mounts, mismatched markers and unapproved images.

## Smoke Jobs

Attach the candidate read-only. Provide separate result storage and an executable 2 GiB scratch volume.
Allow the conductor to supply the Node.js header check and the Bash installation check.
The Job drops all capabilities before it adds SYS_CHROOT, DAC_OVERRIDE, CHOWN, FOWNER, SETUID, SETGID and SETFCAP.
Keep privilege escalation disabled. Do not grant SYS_ADMIN or attach a FUSE device.

Keep staging and live Git checkouts separate. Keep both checkouts and signing keys outside the builders.
