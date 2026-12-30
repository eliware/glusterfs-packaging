# Requirements

## Development

Use Node.js 26 or later and npm. Run `npm ci` before repository checks.
Run `npm test` to check lint, formatting, dependencies, packaging, and tests.

Use Docker Engine only for local image builds and isolated container smoke checks.
Scheduled builds use [Kubernetes Jobs for packages](PIPELINE.md#package-jobs) and remote BuildKit workers for images.

## Scheduled operations

Run `bin/conductor/service.mjs` from an unprivileged Kubernetes CronJob.
Build the conductor image from this repository and use its immutable release tag.
Give the conductor access to the Kubernetes API, its execution Lease, shared worker Leases, and smoke Jobs.
Grant Kubernetes `get` and `update` on only the three precreated shared worker Leases.
Do not grant create, patch, or delete permission on shared worker Leases.

Provide separate state, workspace, scratch, result, log, staging, and live storage roots.
Keep build worker certificates and registry credentials in read-only secret mounts.
Give the conductor write access to private GHCR staging and give smoke Jobs pull access.

Provide publication credentials only to the conductor when a run requires publication.
Keep credentials, private paths, server addresses, and runtime state outside Git.

Set `GLUSTER_EXPECTED_SOURCE` from the [approved storage configuration](PIPELINE.md#gluster-source-checks) before scheduled runs.
Set `CONDUCTOR_BUILD_WORKERS_CONFIG_FILE` to worker endpoints, Lease names, retry limits, and TLS paths.
Set `CONDUCTOR_SMOKE_REGISTRY_REPOSITORY` to a separate private GHCR package.
Set `CONDUCTOR_SMOKE_FUSE_DEVICE` to the configured `domain/resource` device name.
Read [the pipeline guide](PIPELINE.md) for storage boundaries and recovery steps.

## Local operations

Use the local commands in [the usage guide](usage.md) for dry runs and one-off runs.
Install RPM repository tools only when a local command requires them.
Install Google Chrome for release cards. Set `CHROME_BIN` when its path differs from `/usr/bin/google-chrome`.
Use Docker Engine for local image builds and package or image smoke checks.
Keep local smoke credentials and inputs separate from scheduled release credentials.

## Conductor image

The public image `ghcr.io/eliware/glusterfs-packaging` runs the conductor as UID 10001.
The release workflow builds the root Dockerfile on a Linux x86-64 runner for `linux/amd64`.
The build uses the repository root, the npm lockfile and the CentOS Stream 10 Node.js 26 base.
The Dockerfile copies Docker and Buildx from the pinned Docker image and Buildctl from BuildKit v0.35.2.
The optional `CONDUCTOR_SOURCE_REVISION` build argument supplies the Git commit.
Without that argument, the build reads the checkout `HEAD` and accepts only a full commit hash.

The workflow publishes only `vMAJOR.MINOR.PATCH` tags and checks the registry digest.
Public readers can pull the image. Only the publication job needs package write access.
Publication does not deploy. Record the immutable digest before rollout.

## Offline checks

Use Docker Engine with Buildx and OCI export support. Install Node.js 26 and tar.
Run these commands from the repository root after `npm ci`.

```sh
docker build --builder default -t local/conductor:check .
npm run verify:recovery -- local/conductor:check
docker run --rm --network none local/conductor:check
```

The recovery check uses a local archive and two temporary directories.
Both copies must match the archive digest.
The final command starts the container entrypoint and `bin/conductor/service.mjs` without worker settings.
The dry run must report `CONDUCTOR_BUILD_WORKERS_CONFIG_FILE is required` and exit with code 1.
The launcher must skip the wet run.

## Shutdown

Send SIGTERM to the container to request shutdown.
The entrypoint stops its child process. That process stops the current conductor child.
The conductor cancels active work through its abort controller and runs cleanup.
Repeated signals share one shutdown request.
If the runtime forces termination, check the Lease and export state before a retry.

## Check new build contexts

Run `npm run verify:contexts` with Node.js 26 from the repository root.
The check creates new package and image directories for all six targets without checkpoints.
The RAM launcher reports that it requires `SOURCE_COMMIT`.
The RPM and DEB launchers load their configuration. Node.js then blocks writes and child processes with `ERR_ACCESS_DENIED`.

The check loads the build modules before it removes the sanitizer from each temporary copy.
Each launcher must then report `ERR_MODULE_NOT_FOUND` for that dependency.

The image check verifies local Dockerfile inputs and runs the bootstrap command with Node.js.
The DEB Dockerfile copies the brand asset. Only the RPM images start the bootstrap command.
The checks do not compile packages or access a registry.
The offline recovery command also runs these checks inside the local conductor image.
