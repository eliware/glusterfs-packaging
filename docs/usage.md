# Conductor usage

## Prepare a local host

Install Node.js 26 or later. Run `npm ci` in the repository.
Use `node bin/conductor.mjs --help` to inspect options without starting a run.

## Select lanes

Set `CONDUCTOR_LANES` to `epel10-stable`, `epel10-rolling` or both names separated by a comma.
The default selects both. See [the environment example](../.env.example) for the required settings.

## Check the project

Run `npm test` for aggregate validation.
Run `npm run verify:gluster` for isolated storage checks. See [the configuration guide](CLUSTER-BOUNDARIES.md) for the local compiler and signing mounts.

## Run modes

The dry run queries upstream sources. Use `node bin/conductor.mjs --dry-run` only when upstream access is available.
The conductor runs the dry check before its wet run. A wet run can build, sign and publish packages.

Use `--no-publish` to withhold publication. Use `--no-rebuild` to require existing verified checkpoints.
Reserve `--force` for approved rebuilds. Preserve existing records before any retry.
Publish only signed conductor candidates. The publisher rejects older RPM directories without verified build proof.

## Commands and shutdown

Run `npm run conductor -- --help` to see the CLI options. Without arguments, the CLI also prints help.
Select one mode with `--dry-run` or `--wet-run`. Only the container entrypoint starts both phases in sequence.

Use `--candidate-path PATH` to override the workspace root. Use `--repo-path PATH` to override the publication root.
Match the staging path to the Git settings in the [environment reference](../.env.example).

The image starts `bin/conductor/container-entrypoint.mjs`. It prepares signing in Kubernetes and starts `bin/conductor/service.mjs`.
The parent process sets `CONDUCTOR_SERVICE_CHILD=1` to prevent duplicate failure notices. The CLI uses `bin/conductor.mjs`.

A shutdown signal requests cancellation and sets exit code 1.
If configuration fails, restore the previous settings before a retry. Preserve [recovery records](recovery.md).

With a signed provenance directory and the corresponding public key, run `npm run verify:provenance -- DIRECTORY`.
Add `--tree-root PATH` when the package tree differs from that directory. If verification passes, the command exits with code 0.

## Source availability

The conductor queries only the selected sources. If one source fails, the container preflight checks the available lane.
If all selected sources fail, the preflight stops. The wet run checks the selected sources again.
A failed source blocks its lane and marks the run as failed. The other lane can continue while shared checks pass.

The signing command `node bin/sign-repository.mjs VERSION_DIR STABLE_DIR` requires the signing configuration and RPMs.
Both paths default to `artifacts/el10/x86_64/stable` under the application root.
When the paths match, the command signs the RPMs and skips the repository copy.
