# AGENTS.md

## Project

Maintain @eliware/glusterfs-packaging RPM builds, signed repositories, the conductor image and release records.

## Scope and boundaries

Keep RPM publication and conductor releases in this repository. GitOps manages deployment.
Keep publication credentials and runtime state outside Git.

## Layout

Keep implementation modules in `src/`.
Keep launchers in `bin/`.
Keep tests in `tests/` and fixtures in `test-fixtures/`.
Keep examples in `examples/`, documentation in `docs/`, and specifications in `specs/`.

## Development

Use Node.js 26 or later and native ESM for maintained JavaScript modules.
Keep each source module focused on one purpose.

## Validation

Run `npm test` for aggregate validation.
Run `npm run lint` for lint checks.
Run `npm run audit` for dependency checks.
Run `npm run format` to format files.
Run `npm run format:check` to check formatting.

## Security

Keep credentials, secrets, private data, and runtime state out of Git.

## Changes

Update focused tests and user documentation when behavior changes.
Describe every user-visible change in `RELEASE_NOTES.md`.

## Application

Run the full `npm test` suite for final validation before a commit.
Run focused tests first during development.
Pass one or more test paths to `npm test`.
Run one test file with `npm test -- tests/path/to/example.test.mjs`.
Run multiple test files with `npm test -- tests/path/to/first.test.mjs tests/path/to/second.test.mjs`.
Prevent repeated full-suite runs during development.

## GHCR publication

Image: ghcr.io/eliware/glusterfs-packaging

Pull command: docker pull ghcr.io/eliware/glusterfs-packaging:v27.0.17

Supported tags: vMAJOR.MINOR.PATCH

Deployment boundary: Publication does not deploy. Use an immutable version tag and record its SHA-256 digest.
