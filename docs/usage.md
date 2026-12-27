# Release conductor

The conductor checks release inputs, builds package and image lanes, validates artifacts, and publishes approved results. Read the [pipeline guide](PIPELINE.md) before you operate a release.

## Prepare the operator host

Use Node.js 26 or later and Docker Engine on the operator host. Install production dependencies from the repository root:

```sh
npm ci --omit=dev
```

Read `.env.example` for documented environment variables and defaults. Package build scripts read configuration files under `config/`, then apply process environment overrides. The conductor does not load a local `.env` file automatically.

Keep signing keys, webhook secrets, registry credentials, and deployment settings outside Git. Use operator-managed secret stores for credentials.

## Inspect a release

Run a dry run to check inputs and planned work without building or publishing:

```sh
node bin/conductor.mjs --dry-run
```

Use `--help` to list supported modes and path overrides:

```sh
node bin/conductor.mjs --help
```

Run `npm run conductor -- --help` to see conductor options. Read the [pipeline guide](PIPELINE.md) before you operate the conductor.

## Run a release

On the configured operator host, start the systemd unit:

```sh
systemctl start gluster-packaging.service
```

The unit runs its own dry-run preflight before a live release. Do not run a separate dry run before you start the unit.

To start a live run directly, run `node bin/conductor.mjs --wet-run`. This mode builds, validates, and publishes release artifacts.

## Limit a run

- Use `--no-publish` to build and validate without publication.
- Use `--force` to ignore valid checkpoints and repeat lane builds.
- Use `--no-rebuild` to stop when a required package checkpoint is missing.
- Use `--candidate-path PATH` to override the workspace root.
- Use `--repo-path PATH` to override the publication root.

Set `CONDUCTOR_LANES` to a comma-separated list of lane IDs to select a subset. Use the IDs in the [pipeline guide](PIPELINE.md). The conductor rejects unknown IDs.

If a run fails, follow the [troubleshooting guide](troubleshooting.md) before you retry it.
