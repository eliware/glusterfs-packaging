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
