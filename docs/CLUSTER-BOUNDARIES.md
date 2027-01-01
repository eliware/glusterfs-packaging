# Kubernetes configuration

## One conductor image

Build the root Dockerfile for Linux x86_64. GitOps pins the CronJob to the released digest.
Set `CONDUCTOR_IMAGE` to the same `ghcr.io/eliware/glusterfs-packaging@sha256:<digest>` reference.
The Dockerfile records the detached release commit in `/app/revision.env`. Use the default entrypoint.

Run as UID and GID 10001. Grant group write access to writable volumes.
Drop all capabilities and disable privilege escalation. Keep the root filesystem read-only.
Provide writable temporary storage and a writable home for Git and SSH.

Keep the existing conductor Lease and its `ServiceAccount` permissions.
The conductor needs no child Job, Pod log, BuildKit, registry write or Docker socket access.

## Gluster volumes

Set `GLUSTER_EXPECTED_SOURCE` from trusted deployment configuration. Use the exact Gluster host and volume.
Use these separate writable mounts from the same Gluster volume.

- Attach `/glusterfs-packaging/builds/epel10-stable` at `/lanes/epel10-stable`.
- Attach `/glusterfs-packaging/builds/epel10-rolling` at `/lanes/epel10-rolling`.
- Attach `/glusterfs-packaging/exchange/workspaces` at `CONDUCTOR_WORKSPACE_ROOT` (default `/var/lib/gluster-packaging/workspaces`).

Give each lane a regular `.lane` file with its exact lane ID and no newline.
Keep the state, logs, staging and live checkouts separate. Preserve the prior deployment and its checkpoints for rollback.
The conductor rejects incorrect sources, nested mounts, duplicate mounts and incorrect lane markers.

## Memory and isolation

Attach a dedicated executable `emptyDir` with `medium: Memory` and `sizeLimit: 2Gi` at `/workspace`.
Allow memory for the compiler and conductor and the RAM disk.
Provide writable memory for `/tmp`, `/var/tmp` and `/dev/shm`. Python uses shared memory for process locks.

Allow Landlock system calls. Landlock restricts the compiler's filesystem access without elevated privileges.
The local build fails if the kernel cannot enforce these rules.
Keep secrets outside the compiler paths in `containers/restrict.sh`. Do not attach credentials under `/etc`, temporary storage or the build workspace.

## Signing

Attach the private key from a Kubernetes Secret at `/run/key/private.asc` (read-only).
Supply the full fingerprint through `RPM_SIGNING_KEY`. Attach a separate writable memory volume at `/run/signing`.
The entrypoint creates `/run/signing/gnupg` with mode 0700 and imports the key there.
It checks the fingerprint and uses that key for RPMs, build records, provenance and release manifests.

The temporary RPM key database stays under `/run/signing/rpmdb`. Keep Git credentials under a separate protected path.

Before rollout, verify the mounts, permissions and memory limits with GitOps. Keep the prior schedule unchanged until approval.
