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

## Image publication and offline checks

The public image at `ghcr.io/eliware/glusterfs-packaging` contains the RPM conductor. Anyone can pull a published version.
The [publication workflow](../.github/workflows/ghcr.yaml) validates version tags and grants package writes only to the publication job.

It builds the repository root on the Linux AMD64 runner. The EL10 toolchain targets x86_64.
The [Dockerfile](../Dockerfile) uses the CentOS Stream 10 Node.js 26 base and installs production dependencies from the lockfile.
It includes the package tools, EL10 configuration, patches, templates, assets and guides.
The workflow publishes only `vMAJOR.MINOR.PATCH` and verifies the registry digest. Publication does not deploy.

From a clean checkout, run these commands with Docker Engine and access to build dependencies.
The build argument supplies the revision when Git uses a branch reference.

```sh
docker build --build-arg CONDUCTOR_SOURCE_REVISION="$(git rev-parse HEAD)" -t conductor-local .
docker run --rm --network none --entrypoint node conductor-local bin/conductor.mjs --help
docker run --rm --network none conductor-local
```

The help command prints the available modes and exits with code 0.
Without cluster settings or network access, the default command starts the dry run.
The process reports `getaddrinfo ENOTFOUND api.github.com` and exit code 1. GitOps verifies connected operation separately.

## Run identity and readiness

Allow one conductor for each state root. Give each concurrent installation a distinct `CONDUCTOR_SNOWFLAKE_WORKER_ID`.
The default is 0 for a single installation. The conductor reserves separate process IDs for each generator.
Matching holder IDs cannot override an active Lease. The conductor stops renewal at expiry.

Set `CONDUCTOR_CANDIDATE_READY_TIMEOUT_MS` to a positive integer in milliseconds. The default is 120000.
An invalid value stops the conductor before signing. Restore the previous value before a retry.

Use integer values in seconds from 3 to 2147483647 for `CONDUCTOR_KUBERNETES_LEASE_SECONDS` (default 90).
Use integer values in milliseconds from 1 to 2147483647 for `CONDUCTOR_KUBERNETES_RENEW_MS` (default 30000).
Keep the renewal interval shorter than the Lease lifetime.
