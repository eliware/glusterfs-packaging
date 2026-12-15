# Release Notes

## 19.0.0 — 2026-12-14

### Changed

- Local package builds use Linux paths inside containers on every host platform.
- The daily systemd timer runs at 14:00 UTC.
- Release package builds run on the packaging VM. Debian builds use local Docker containers.
- The publisher accepts a local Git checkout. Candidates are signed before Smoke-2, which verifies their local repository signatures.
- Runtime image builds use the signed package repository and signing key from the local publication checkout. They no longer download GlusterFS packages from the live HTTP repository.
- The systemd unit uses local workspace and repository checkout paths under `/var/lib/gluster-packaging` and `/var/eliware/glusterfs-repository`.
- Image publication makes three attempts when registry pushes fail.
- RPM and DEB builds run one at a time across all lanes.
- Package builds copy source checkouts and compiler caches into RAM. Builds sync their caches to the host after compilation passes.

- The project defines release automation requirements in `specs/automation.yaml` under the `eliware/test` directives schema.
- The package manifest and lockfile use version 19.0.0 and the latest declared dependencies.
- The package description and keywords match the approved repository metadata.
- The README uses the approved description and keyword list.
- The release directives use conventions 19.0, and the development toolchain uses `eliware-test` 19.0.0.
- The systemd unit runs the tracked conductor preflight entrypoint.
- The project removes the standalone automation document and obsolete top-level examples, migrations, patches, and release documents.

### Fixed

- Check every required Smoke-2 result before reusing a package checkpoint.
- Remove local paths from published checkpoints and image failure records.
- Reject unresolved source commits and incomplete publication checkpoints.
- Use the resolved base digest for each image build.
- Remove registry tokens from command traces and local paths from public provenance.
- Retry repository pushes on unchanged runs and prevent concurrent lock recovery.

## 16.0.0 — 2026-12-03

### Added

- The repository follows Eliware conventions 16.0.0 and uses `eliware-test` 16.0.0.
- The documentation covers setup, package use, configuration, operations, and troubleshooting.
- The project separates source modules, launchers, development scripts, tests, fixtures, documentation, and specifications.
- The tests match source modules and enforce full coverage in all four categories.
- The conductor records execution traces for packaging stages and reports subprocess failures with useful details.
- CI runs six package build jobs in parallel and validates published repository consistency.
- The build workflow matches dispatched runs by title and UUID.

### Changed

- The package manifest and lockfile use version 16.0.0 and current declared dependencies.
- Prettier uses version 3.10.2.
- The conductor reuses completed Debian package candidates for image builds and preserves their metadata and provenance paths.
- The publication pipeline serializes repository metadata updates, commits repository changes only after success, and uses Git snapshots for publication.
- Saved conductor state and publication data use configured volume paths.
- A no-change run performs read-only checks and does not modify release data.
- Metadata schema versions are tracked independently from the package version.
- The catalog and release reports include package, image, and validation details.
- RPM signing and metadata validation occur before smoke validation and publication.
- The HTTP application runs as the separate `gluster-http` package.
- The README links to runnable examples and standard documentation indexes.

### Fixed

- The guides list publication error logs and stale-lock checks.
- The repository indexer includes paths in filesystem error messages and logs optional metadata read errors.

- The DEB package workflow uses the existing `bin/build-debs.mjs` launcher.
- The RPM builder, conductor, and APT signing launchers reference modules at their current paths.
- Catalog rebuilds read older failure records.
- Publication logs stay out of provenance assets.
- RPM previews publish at their expected paths, and reports resolve local assets correctly.
- The conductor creates publication log directories before writing logs.
- Build workflows preserve ccache files without copying source ownership or timestamps.
- Debian builds check that both shell patch targets exist before applying the rolling-source workaround.
- The pipeline tracks moving operating-system base image tags and uses compatible test tools.
- Debian image builds use available package candidates.
- The conductor passes wrapped provenance writers to image lanes so RPM image builds complete.
- Release reports load the brand image from the repository assets directory.
- The systemd unit uses the current checkout, and package build workflows send requests from tracked paths.
- Docker Hub quota checks process missing response headers.
- Package checkpoint matching preserves reused candidates, and final publication checks run after catalog reconciliation.
- Optional image failures do not invalidate completed package lanes.
- Unchanged conductor runs complete as no-ops without modifying state.
- Repository publication uses distribution-specific preview metadata paths and avoids misplaced Debian metadata.
- RPM signing works in noninteractive runs, and package retention follows the candidate policy.
- Repository and image publication preserve candidate integrity and validate reused package checkpoints.
- The test suite blocks network access and covers lane publication and package regressions.

## 0.1.0 — 2026-08-18

### Added

- The first release builds reproducible RPM and DEB packages for EL10, Debian 12, and Ubuntu 24.04.
- The release conductor checks upstream inputs, schedules six package lanes, and publishes signed repositories.
- Package and image checks validate installs, daemon behavior, volume operations, repository metadata, and provenance.
- Runtime images support RPM and DEB systems and record image digests and validation results.
- The catalog records release manifests, package provenance, image provenance, and validation reports.
- The public site provides repository browsing, setup guides, image examples, release details, and health checks.
- The project documents its pipeline, metadata contracts, operations, and release boundaries.
