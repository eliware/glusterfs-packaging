# GlusterFS packaging pipeline

This guide describes the release pipeline in `eliware/glusterfs-packaging`. Update it when the pipeline changes.

## Release lanes

The local conductor coordinates six package lanes:

| Lane             | Package     | Repository         |
| ---------------- | ----------- | ------------------ |
| `epel10-stable`  | RPM         | CentOS Stream 10   |
| `epel10-rolling` | RPM preview | CentOS Stream 10   |
| `debian-stable`  | DEB         | Debian 12 bookworm |
| `debian-rolling` | DEB preview | Debian 12 bookworm |
| `ubuntu-stable`  | DEB         | Ubuntu 24.04 noble |
| `ubuntu-rolling` | DEB preview | Ubuntu 24.04 noble |

The conductor builds RPM and DEB candidates in local Docker containers.
The packaging VM creates RPM repository metadata. Package Smoke-2 and runtime image builds use local Docker. Runtime
images install from the signed package repository in the local publication
checkout, not from the live HTTP repository.

## Components

The `bin/conductor.mjs` entrypoint runs through the `gluster-packaging.service` systemd unit. The unit runs a dry-run preflight before it starts a live run. A failed preflight prevents the live run and sends a Discord notification.

The conductor owns the global run lock, checkpoint state, and publication queue. It also checks upstream revisions, base image digests, registry quotas, signing settings, Docker, and the local publication checkout before it starts package work.

RPM and DEB package builds share `local-package-build.lock`, so only one runs at a time.
Each build runs in a Docker container with a 10 GiB tmpfs workspace. Temporary
compiler files also use tmpfs. Set `BUILD_TMPFS_SIZE` to change the workspace
limit. Packages and logs remain on disk.

The host stores source checkouts under `/var/lib/eliware/glusterfs-packaging/checkouts`
in `stable` and `rolling` directories. Each checkout is updated to the resolved commit.
The container copies it into tmpfs before compilation.

The host stores compiler caches under `/var/lib/eliware/glusterfs-packaging/ccaches`
in `rhel`, `debian`, and `ubuntu` directories. The container copies the matching cache
into tmpfs and syncs it to the host after compilation succeeds. Failed builds keep
the host cache unchanged. Set `BUILD_STATE_ROOT` to change the parent directory.
Set `CHECKOUT_ROOT` and `CCACHE_ROOT` to configure the locations separately.

Existing DEB packaging archives seed the RAM workspace when available.
Smoke-2 checks use `local-smoke-2.lock`.
Local image builds, Smoke-3 checks, and publication use `local-image-build.lock`.
A publication queue serializes shared metadata updates. Each publisher also takes
`metadata/publication.lock` under the publication root to prevent overlapping updates.

The conductor writes canonical state to `metadata/conductor-state.json` under the publication root. Its local state folder stores locks and temporary status files.

## Input checks

Before package work starts, the conductor checks the stable GlusterFS tag, the `devel` commit, supported OS base tags, GitHub access, and registry digests. It checks Docker Hub quota when it must inspect an unpinned Docker Hub tag.

The conductor selects the highest stable tag in the `v<major>.<minor>` format from the release API response. It resolves the tag to a commit before building.

Docker Hub checks require both quota headers and at least 24 remaining pulls. Network failures and server errors use bounded retries. A low quota stops the run before package work starts.

The conductor resolves each moving OS base tag to its current digest. It uses that digest for checkpoint checks, provenance, and the image build. The builder rejects a changed tag before it starts the build.

## Checkpoints

The conductor checks package and image checkpoints separately. A package checkpoint can skip compilation when the source commit, lane, format, OS, suite, and version match. It requires passed Smoke-1 and Smoke-2 records, provenance, repository metadata, and signatures.

An image checkpoint must match the source commit, moving base tag, resolved base digest, package provenance, image tag, container checks, and immutable image digest. It also requires a valid provenance record. A package checkpoint does not mark an image complete.

When every checkpoint matches, the conductor exits without rewriting release metadata. When one OS base digest changes, it rebuilds that OS image. Other current package and image checkpoints remain valid.

## Release sequence

For each lane with incomplete work, the conductor follows these steps:

1. Build the package candidate on the packaging VM.
2. Check the candidate files, readiness record, and Smoke-1 result.
3. Sign the local candidate and run Smoke-2 in Docker for each package target.
4. Write and verify package provenance.
5. Sign and publish the RPM or APT repository.
6. Check repository metadata, checksums, signatures, and the published path.
7. Build each matching runtime image with local Docker.
8. Run Smoke-3 and check immutable image labels.
9. Publish each passed image to GHCR and record its digest.
10. Write image provenance, catalogs, indexes, manifests, and checkpoints.

Smoke-2 uses `bin/smoke-install.mjs` for RPM targets and `bin/smoke-install-deb.mjs` for DEB targets. Each check attaches the candidate as read-only data and writes a validation record.

Smoke-3 uses `bin/container-smoke.mjs` for RPM images and `bin/container-smoke-deb.mjs` for Debian-family images. It checks package state, command access, daemon startup, volume operations, and cleanup. `bin/image-labels.mjs` checks immutable provenance labels.

The local image helper is `bin/build-publish-image-local.mjs`. It installs from the signed repository, runs the OS lifecycle check, records the GHCR digest, and updates the catalog.

## State and recovery

The configured workspace root stores lane workspaces and build logs. The publication root stores repositories and release metadata. Container image layers stay in GHCR.

After a live run publishes changes, the configured repository script commits and pushes the publication repository. An unchanged run also retries the push. Git history stores prior repository states. Backups use separate operational tooling.

When a lane fails, the conductor records the lane and stage. Other lanes can complete their work and publish. A later run uses valid checkpoints and continues at the first incomplete stage.

The conductor commits validated results from incomplete runs when catalog validation and release report generation pass.
The operator receives a failure notification for failed lanes.
If the conductor cannot write image failure provenance, it records the failure locally. Final publication validation requires that provenance before the repository commit.

On Linux, the conductor compares the lock owner's process start time and boot ID to identify a different process with the same PID.
If process identity is unavailable, the conductor keeps the lock while its PID is active.

Temporary candidates and logs are removed after provenance and publication work ends. Lane caches remain until an operator enables cache removal in the guarded seed restore command.

Run a direct dry run with:

```sh
node bin/conductor.mjs --dry-run
```

For a release run, start the systemd unit. It performs the preflight itself:

```sh
systemctl start gluster-packaging.service
```

Do not run a separate dry run before starting the unit.

## Workflow inventory

Package build workflows are not part of the release path. The repository CI
workflow validates source changes separately.
