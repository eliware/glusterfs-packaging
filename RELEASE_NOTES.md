# Release Notes

## 16.0.0 — 2026-12-01

### Added

- The repository follows Eliware conventions 16.0.0 and uses `eliware-test` 16.0.0.
- The documentation covers setup, package use, configuration, operations, and troubleshooting.
- The project separates source modules, launchers, development scripts, tests, fixtures, documentation, and specifications.
- The tests match source modules and enforce full coverage in all four categories.

### Changed

- The package manifest and lockfile use version 16.0.0 and current declared dependencies.
- The conductor reuses completed Debian package candidates for image builds.
- The publication pipeline serializes repository metadata updates and keeps immutable release records.
- The catalog and release reports include package, image, and validation details.

### Fixed

- Catalog rebuilds read older failure records.
- Publication logs stay out of provenance assets.
- RPM previews publish at their expected paths, and reports resolve local assets correctly.
- Build workflows preserve ccache files without copying source ownership or timestamps.
- Debian builds check that both shell patch targets exist before applying the rolling-source workaround.
- The pipeline tracks moving operating-system base image tags and uses compatible test tools.
- Debian image builds use available package candidates.
- The conductor passes wrapped provenance writers to image lanes so RPM image builds complete.
- Release reports load the brand image from the repository assets directory.
- The conductor retains workflow run identity and matches dispatched runs by title and UUID.

## 0.1.0 — 2026-08-18

### Added

- The first release builds reproducible RPM and DEB packages for EL10, Debian 12, and Ubuntu 24.04.
- The release conductor checks upstream inputs, schedules six package lanes, and publishes signed repositories.
- Package and image checks validate installs, daemon behavior, volume operations, repository metadata, and provenance.
- Runtime images support RPM and DEB systems and record image digests and validation results.
- The catalog records release manifests, package provenance, image provenance, and validation reports.
- The public site provides repository browsing, setup guides, image examples, release details, and health checks.
- The project documents its pipeline, metadata contracts, operations, and release boundaries.
