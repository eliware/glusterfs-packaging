# Requirements

## Development

Use Node.js 26 or later and npm. Run `npm ci` before repository checks.
Run `npm test` to check lint, formatting, dependencies, packaging, and tests.

Use Docker Engine only for local image builds and isolated container smoke checks.
Scheduled package and image builds use remote BuildKit workers.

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
