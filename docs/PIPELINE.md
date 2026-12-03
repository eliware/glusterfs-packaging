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

GitHub Actions runs the CPU-heavy package builds on self-hosted ARC runners. Each builder runs Smoke-1 and copies the candidate to its lane workspace. The conductor runs Smoke-2 and all image work with local Docker.

## Components

The `bin/conductor.mjs` entrypoint runs through the `gluster-packaging.service` systemd unit. The unit runs a dry-run preflight before it starts a live run. A failed preflight prevents the live run and sends a Discord notification.

The conductor owns the global run lock, checkpoint state, and publication queue. It also checks upstream revisions, base image digests, GitHub access, quotas, signing settings, Docker, and repository storage before it starts package work.

Package builds can run on separate ARC runners. Local Smoke-2 checks use `local-smoke-2.lock`.
Local image builds, Smoke-3 checks, and publication use `local-image-build.lock`.
A publication queue serializes shared metadata updates. Each publisher also takes
`metadata/publication.lock` under the publication root to prevent overlapping updates.

The conductor writes canonical state to `metadata/conductor-state.json` under the publication root. Its local state folder stores locks and temporary status files.

## Input checks

Before package work starts, the conductor checks the stable GlusterFS tag, the `devel` commit, supported OS base tags, GitHub access, and registry digests. It checks Docker Hub quota when it must inspect an unpinned Docker Hub tag.

Docker Hub checks require both quota headers and at least 24 remaining pulls. Network failures and server errors use bounded retries. A low quota stops the run before package work starts.

The conductor resolves each moving OS base tag to its current digest. It records that digest for checkpoint checks and provenance. Image builds use the moving tag and record the resolved digest.

## Checkpoints

The conductor checks package and image checkpoints separately. A package checkpoint can skip compilation when the source commit, lane, format, OS, suite, and version match. It requires passed Smoke-1 and Smoke-2 records, provenance, repository metadata, and signatures.

An image checkpoint must match the source commit, moving base tag, resolved base digest, package provenance, image tag, container checks, and immutable image digest. It also requires a valid provenance record. A package checkpoint does not mark an image complete.

When every checkpoint matches, the conductor exits without rewriting release metadata. When one OS base digest changes, it rebuilds that OS image. Other current package and image checkpoints remain valid.

## Release sequence

For each lane with incomplete work, the conductor follows these steps:

1. Start the package build workflow and monitor its status.
2. Check the candidate files, readiness record, and Smoke-1 result.
3. Run Smoke-2 locally in Docker for each required package target.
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

After a live run publishes changes, the configured repository script commits and pushes the publication repository. Git history stores prior repository states. Backups use separate operational tooling.

When a lane fails, the conductor records the lane and stage. Other lanes can complete their work and publish. A later run uses valid checkpoints and continues at the first incomplete stage.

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

The conductor starts only these package workflows:

- `.github/workflows/rpm-package-build.yml`
- `.github/workflows/deb-package-build.yml`

Builder image workflows maintain ARC toolchain images. The release pipeline does not start them.
