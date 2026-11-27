# Automated build and release

This file is a short operational overview. The authoritative description of
the pipeline, stages, checkpoints, locks, artifacts, and recovery behavior is
[`docs/PIPELINE.md`](docs/PIPELINE.md). Update that document when the
implementation changes.

## Orchestrator

The local `gluster-packaging` conductor is `bin/conductor.mjs`.
The systemd timer starts it through `bin/conductor/service.mjs`.
That unit runs a dry-run preflight before it starts the wet run.
A failed phase sends a Discord notification. The conductor owns the
global run lock and is the only process that updates checkpoints, validation
metadata, catalogs, provenance, and release manifests.

The conductor verifies upstream GlusterFS revisions and base image tags with current digests.
It checks GitHub access, quotas, signing settings, Docker, and repository storage before it sends build jobs.
Do not use SHA pins in base OS image references.
A changed tag digest invalidates only that OS image's checkpoint.
The conductor reuses unchanged package and image checkpoints.
If a required input cannot be verified, the conductor stops without scheduling
a build or changing release metadata.

## Package lanes

The conductor independently evaluates and, when needed, dispatches six package
lanes:

| Lane             | Package target                                  | Builder                 |
| ---------------- | ----------------------------------------------- | ----------------------- |
| `epel10-stable`  | CentOS Stream 10 / EL10-compatible RPMs         | `rpm-package-build.yml` |
| `epel10-rolling` | CentOS Stream 10 / EL10-compatible RPM previews | `rpm-package-build.yml` |
| `debian-stable`  | Debian 12 bookworm DEBs                         | `deb-package-build.yml` |
| `debian-rolling` | Debian 12 bookworm DEB previews                 | `deb-package-build.yml` |
| `ubuntu-stable`  | Ubuntu 24.04 noble DEBs                         | `deb-package-build.yml` |
| `ubuntu-rolling` | Ubuntu 24.04 noble DEB previews                 | `deb-package-build.yml` |

The CPU-heavy package builders run through GitHub Actions on the applicable
self-hosted ARC scale set. Each builder uses a lane workspace and RAM-backed temporary storage, preserves its ccache, builds the requested commit, and runs package Smoke-1 locally. The builder copies each candidate and its logs to the shared workspace.

Package checkpoints do not depend on image checkpoints. A valid package
checkpoint allows later runs to skip package compilation and checking
for missing publication, provenance, validation, or image work.

## Release stages

For each incomplete lane, the conductor follows this sequence:

1. Send the package build job and monitor its progress.
2. Verify the candidate and its Smoke-1 result.
3. Run package Smoke-2 locally in Docker against the candidate.
4. Sign and publish the passing RPM or APT repository.
5. Build the matching runtime image locally.
6. Run image Smoke-3 and verify immutable labels.
7. Publish the passing image directly to GHCR.
8. Write package/image provenance, validation records, catalog data, and
   checkpoints.

Smoke-2 is serialized by a local lock to prevent concurrent work on the development machine.
Image build, Smoke-3, and local image publication are likewise serialized by a
local image lock. Metadata publication uses the separate publication queue.
The conductor may plan lanes in parallel, and package builders may run
at the same time on ARC. A failure affects only its lane. Other lanes
may complete and publish independently.

Final images are built by `bin/build-publish-image-local.mjs`. The local
flow installs from the signed published repository, runs the OS lifecycle test, records the immutable GHCR digest, and updates the
catalog. No final-image GitHub workflow, Docker-in-Docker sidecar, or image
builder ARC runner is required.

## State and backups

Conductor state is stored under the configured state root. Lane workspaces
that remain between runs and retained build logs are under the configured workspace root.
Published repositories and release metadata are under the configured
repository publication root.

After a live run publishes changes, the configured repository script commits
and pushes the publication repository.
Git is the source of truth for published packages, metadata, provenance, and
release records. Repository backups are separate operational tooling and are
not invoked by the conductor.

Use a direct dry run to inspect discovery, checkpoint decisions, and planned
lane transitions without dispatching workflows or publishing artifacts:

```sh
cd <project-root>
node bin/conductor.mjs --dry-run
```

For a release, start the systemd unit. It runs a dry-run gate before the live
run. Do not run a separate dry run first:

```sh
systemctl start gluster-packaging.service
```

For the complete workflow, artifact layout, validation requirements, and
failure/retry behavior, use [`docs/PIPELINE.md`](docs/PIPELINE.md).
