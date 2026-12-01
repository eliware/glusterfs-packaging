# Troubleshooting

## Check a failed conductor run

Check the systemd unit status and recent log entries:

```sh
systemctl status gluster-packaging.service
journalctl -u gluster-packaging.service -b --no-pager
```

Read the conductor state at `metadata/conductor-state.json` under the
publication root. Find the failed lane and stage, then inspect that lane's
workspace logs. See the [logs guide](logs.md) for record locations.

## Check a failed package workflow

Open the GitHub Actions run for the RPM or DEB package workflow. Read the
workflow log before you retry the lane. The conductor checks the candidate and
Smoke-1 result before it starts local Smoke-2 checks.

## Check a publication failure

Check the repository metadata, package signatures, and image catalog before you
retry a failed run. A lane can publish artifacts before a later report or
metadata step fails.

## Retry safely

Run a dry run to check current inputs and planned work:

```sh
node bin/conductor.mjs --dry-run
```

Start the systemd unit to run a release. The unit performs its own dry-run
preflight. Do not start a second release while the first run remains active.

Read the [pipeline guide](PIPELINE.md) for checkpoint and recovery behavior.
