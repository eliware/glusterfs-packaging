# Release conductor

The conductor checks release inputs, builds package and image lanes, validates
artifacts, and publishes approved results. Read the [pipeline guide](PIPELINE.md)
before you operate a release.

## Inspect a release

Run a dry run to check inputs and planned work without building or publishing:

```sh
node bin/conductor.mjs --dry-run
```

Use `--help` to list supported modes and path overrides:

```sh
node bin/conductor.mjs --help
```

## Run a release

On the configured operator host, start the systemd unit:

```sh
systemctl start gluster-packaging.service
```

The unit runs its own dry-run preflight before a live release. Do not run a
separate dry run before you start the unit.

To start a live run directly, run `node bin/conductor.mjs --wet-run`. This mode
builds, validates, and publishes release artifacts.

## Limit a run

- Use `--no-publish` to build and validate without publication.
- Use `--force` to ignore valid checkpoints and repeat lane builds.
- Use `--no-rebuild` to stop when a required package checkpoint is missing.
- Use `--candidate-path PATH` to override the workspace root.
- Use `--repo-path PATH` to override the publication root.

Set `CONDUCTOR_LANES` to a comma-separated list of lane IDs to select a subset.
Use the IDs in the [pipeline guide](PIPELINE.md). The conductor rejects unknown IDs.

If a run fails, follow the [troubleshooting guide](troubleshooting.md) before
you retry it.
