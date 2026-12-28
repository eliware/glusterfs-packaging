# GlusterFS packaging pipeline

This guide records the Kubernetes conductor plan and the current repository status.

## Release lanes

The pipeline has six package lanes:

| Lane             | Package     | Target             |
| ---------------- | ----------- | ------------------ |
| `epel10-stable`  | RPM         | CentOS Stream 10   |
| `epel10-rolling` | RPM preview | CentOS Stream 10   |
| `debian-stable`  | DEB         | Debian 12 bookworm |
| `debian-rolling` | DEB preview | Debian 12 bookworm |
| `ubuntu-stable`  | DEB         | Ubuntu 24.04 noble |
| `ubuntu-rolling` | DEB preview | Ubuntu 24.04 noble |

## Intended runtime

The systemd unit and timer remain the operator entrypoints in this repository.
The Kubernetes CronJob describes the planned runtime and is not a deployment instruction.

Build the conductor from the repository Dockerfile on `ghcr.io/eliware/centos10-node26:latest`.
Build with `docker build --pull` to fetch the current `latest` tag.
Increase the package version before you publish an updated conductor image.
The GHCR workflow publishes only the matching `vMAJOR.MINOR.PATCH` tag.
The image contains the Docker CLI and Buildx client. It does not contain a Docker daemon.

Run the conductor as an unprivileged Kubernetes CronJob.
Attach separate staging and live checkouts, durable state, logs, and disposable scratch.
Keep signing keys, GitHub tokens, registry credentials, and runtime state outside Git.
Keep the conductor and ARC runners unprivileged.
Give the conductor access to the Kubernetes API token and CA certificate.
Grant the conductor permission to manage its Lease and create, read, and delete smoke Jobs.

Start one package workflow for each changed lane. Run workflows on nonroot `centos10-node26` ARC runners.
Check out the exact workflow and conductor commits before each build.
Reserve a shared TLS BuildKit worker only during package or image builds.

The workflow checkout runs the launcher against the separate conductor checkout.
The runner uses `configure-buildx` to reserve `arc-buildkit` and releases the worker after the job.
Grant the workflow secret `GHCR_TOKEN` read access to all three private builders.

Connect the smoke PVC at `CONDUCTOR_WORKSPACE_ROOT` in the conductor.
Set `CONDUCTOR_WORKSPACE_PVC_SUBPATH` to the matching directory inside that PVC.
Smoke Jobs read candidate files from that PVC path without copying them.

Do not reserve a worker while a workflow waits, a smoke Job runs, or a different worker is busy.
Return a candidate archive with packages, hashes, readiness records, build details, and logs.
Identify each archive by request, lane, source commit, workflow revision, run, and try number.

Reject untrusted, stale, corrupt, unsafe, duplicate, or oversized archives before extraction.

Run FUSE smoke checks in short-lived privileged Jobs on isolated disposable workers. Disable API token mounts in smoke Jobs.
Give each Job read-only candidate data and local scratch for volume bricks and FUSE paths.
Start `glusterd`, create a volume, attach it through FUSE, test file operations, then clean up.
Test cleanup after timeout and cancellation.
Do not provide smoke Jobs with signing keys, production storage, or live checkout access.

## Current implementation status

The repository contains the conductor image, its versioned release workflow, separate webhook reporting, root validation, and staging push with direct live pull.
The conductor image uses the shared `centos10-node26:latest` base and runs as UID 10001.
The conductor dispatches six package lanes to the RPM and DEB ARC workflows.
The workflows check exact source revisions and build candidates through remote BuildKit.
The conductor validates artifact identity, archive contents, and file hashes before extraction.

The conductor holds a Kubernetes Lease and cancels an active package workflow when the Lease expires.
Smoke-1 uses short-lived privileged Kubernetes Jobs on nodes selected for disposable smoke work.
The Smoke-1 Jobs disable API token mounts and attach candidate files read-only.

In Kubernetes, Smoke-2 copies signed packages into a separate workspace for each target.
The Job reads that copy at `/repo`.
Smoke-3 tests the runtime image by digest in a separate Job before GHCR publication.
Outside Kubernetes, both checks use the local container runtime.

## Configure image builds in Kubernetes

Use the default container entrypoint for scheduled runs.
The release build reads the detached Git `HEAD` without copying Git metadata into the image.
For a branch build, pass the full commit with `--build-arg CONDUCTOR_SOURCE_REVISION=<sha>`.
If you override the revision at runtime, match the full commit to the deployed image.

1. Set `DOCKER_HOST` to a dedicated remote Docker Engine with mutual TLS.
2. Set `DOCKER_TLS_VERIFY=1` and configure `DOCKER_CERT_PATH` for the client.
3. Provide a writable Docker configuration with a remote Buildx builder.
4. Set `BUILDX_BUILDER` to that builder name.
5. Set `CONDUCTOR_SMOKE_REGISTRY_REPOSITORY` to a private repository such as `registry.example.org/qa/gluster`.
6. Grant the conductor push access and the smoke workers pull access to that repository.
7. Configure short retention for temporary tags after the Jobs complete.

Buildx loads the result into the remote engine for label checks, staging and publication.
Do not attach the worker Docker socket in the conductor.
The staging registry must remain separate from GHCR.
Use disposable workers for all three smoke stages.
Give staging registry access only to the build and smoke components.

Local checks cover the same-image offline operation and the unchanged default startup path.
No Kubernetes development environment exists, so local tests cannot prove Kubernetes API behavior.

The rollout checklist must verify all six ARC lanes, private registry access, and the full image matrix.
The rollout checklist must also verify connected Smoke-2 and Smoke-3.
Do not retire the packaging VM until the remaining stages and external runner configuration pass checks.

## State and recovery

Store checkpoints, lock files, and status files under `CONDUCTOR_STATE_ROOT`.
Store disposable build data under `CONDUCTOR_WORKSPACE_ROOT` and `CONDUCTOR_SCRATCH_ROOT`.
Store Smoke-1 result files under `CONDUCTOR_SMOKE_RESULT_ROOT`.
Store logs under `CONDUCTOR_LOG_ROOT`.
Use `PUBLISH_ROOT` for staging and `GLUSTER_LIVE_REPOSITORY_ROOT` for the live checkout.
Keep all configured roots separate.

Refresh the Kubernetes Lease during each run.
When lease refresh fails, abort package workflow polling and cancel active workflows.
Reconcile uncertain results before retrying a failed or interrupted workflow.
Preserve valid checkpoints and reject state that does not match without overwriting it.

## Staging and live checkouts

After final validation, commit and push changes from the staging checkout.
After the push succeeds, run `git pull --ff-only` directly in the clean live checkout.
Verify that both checkouts point to the same commit.
Stop when the live checkout has local changes or diverges.
Retry pending pushes and pulls when no new build is needed.
Readers may see files change during the live pull.

## Development checks

Run local tests with `npm test`.
Use disposable Git remotes and checkouts for push and pull tests.
Use disposable registries for image tests.
Use local scratch and disposable workers for FUSE tests.
Do not use production credentials, live settings, the live cluster, GitOps, or the packaging VM.

## Scope boundaries

Issue #15 covers development changes in this repository with the versioned conductor image release workflow.
It excludes release tags, actual image publication, infrastructure, credentials, scheduling, deployment, cutover, backups, rollback, VM retirement, and post-deployment tests.
It does not allow changes to gitops-k8s, ARC, other repositories, the live cluster, or the VM.
