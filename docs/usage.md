# Release conductor

The conductor checks release inputs, builds package and image lanes, validates artifacts, and publishes approved results. Read the [pipeline guide](PIPELINE.md) before you operate a release.

## Prepare a local host

Use Node.js 26 or later and npm on a local host. Install production dependencies from the repository root:

```sh
npm ci --omit=dev
```

Read `.env.example` for documented environment variables and defaults. Package build scripts read configuration files under `config/`, then apply process environment overrides. The conductor does not load a local `.env` file automatically.

For dry and wet runs, set `CONDUCTOR_BUILD_WORKERS_CONFIG_FILE` to the worker JSON path. The variable has no default. Read the [worker requirements](requirements.md#scheduled-operations).

Set `CONDUCTOR_SNOWFLAKE_WORKER_ID` to an integer from 0 through 31. Give each active conductor deployment a distinct value. The conductor stores new run, request, and reservation holder IDs as decimal strings.

Set `CONDUCTOR_DISCORD_WEBHOOK` to a comma-delimited list of webhook URLs. The conductor trims entries, skips blanks and duplicates, and sends each destination the same notification. It reads `DISCORD_WEBHOOK` only when the primary list has no entries.

Keep signing keys, webhook secrets, registry credentials, and deployment settings outside Git. Use operator-managed secret stores for credentials.

## Configure a local package candidate

Use `bin/build-local-package-candidate.mjs` only with disposable local storage and a container runtime.
The launcher builds one candidate and runs Smoke-1. It does not publish the candidate.

1. Set `CANDIDATE_DIR` and `WORKSPACE_DIR` to separate writable directories.
2. Set `CONDUCTOR_RUN_ID`, `SOURCE_REF` and `SOURCE_COMMIT` for the build.
3. Set `CHANNEL` to `stable` or `rolling`.
4. Set `GLUSTER_VERSION` and `PACKAGE_VERSION` for the target.
5. Select one of these targets.

- For EL10, set `PACKAGE_FORMAT=rpm` and `TARGET_OS=epel10`.
- For Debian, set `PACKAGE_FORMAT=deb`, `TARGET_OS=debian` and `DEB_SUITE=bookworm`.
- For Ubuntu, set `PACKAGE_FORMAT=deb`, `TARGET_OS=ubuntu` and `DEB_SUITE=noble`.

The launcher selects the matching file under `config/`. Changing `DEB_SUITE` alone does not select a different configuration.
`CONTAINER_RUNTIME` defaults to `docker`. The launcher forwards a nonempty `JOBS` value to the builder.
The smoke container uses `SMOKE_NETWORK` or defaults to `none`. If the test needs a network, use an isolated internal network.

Run `node bin/build-local-package-candidate.mjs` from the project root.
Check `validation.json` and `result.json` in `CANDIDATE_DIR` before you use the candidate.

## Inspect a release

Run a dry run to read inputs and report planned work:

```sh
node bin/conductor.mjs --dry-run
```

The dry run leaves state, locks, Leases, Jobs, builds, and publications unchanged. It sends no notifications.

Use `--help` to list supported modes and path overrides:

```sh
node bin/conductor.mjs --help
```

Run `npm run conductor -- --help` to see conductor options. Read the [pipeline guide](PIPELINE.md) before you operate the conductor.

## Run a one-off release

Run `node bin/conductor.mjs --wet-run` to start a one-off live run. This mode builds, validates, and publishes release artifacts.
For scheduled runs, use `bin/conductor/service.mjs` in an unprivileged Kubernetes CronJob.
This command runs a dry-run preflight before the live run.
Read the [pipeline guide](PIPELINE.md) for scheduled runtime requirements.

## Limit a run

- Use `--no-publish` to build and validate without publication.
- Use `--force` to ignore valid checkpoints and repeat lane builds.
- Use `--no-rebuild` to stop when a required package checkpoint is missing.
- Use `--candidate-path PATH` to override the workspace root.
- Use `--repo-path PATH` to override the publication root.

Set `CONDUCTOR_LANES` to a comma-separated list of lane IDs to select a subset. Use the IDs in the [pipeline guide](PIPELINE.md). The conductor rejects unknown IDs.

If a run fails, follow the [troubleshooting guide](troubleshooting.md) before you retry it.
