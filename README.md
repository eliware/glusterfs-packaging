# [![eliware.org](https://eliware.org/logos/brand.png)](https://discord.gg/M6aTR9eTwN)

## @eliware/glusterfs-packaging [![License](https://img.shields.io/github/license/eliware/glusterfs-packaging)](https://github.com/eliware/glusterfs-packaging/blob/main/LICENSE) [![CI](https://github.com/eliware/glusterfs-packaging/actions/workflows/ci.yaml/badge.svg)](https://github.com/eliware/glusterfs-packaging/actions/workflows/ci.yaml)

Reproducible GlusterFS package builds, signed repositories, runtime images, and release provenance.

## Table of Contents

- [Features](#features)
- [Requirements](#requirements)
- [Setup](#setup)
- [Usage](#usage)
- [Development](#development)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Security](#security)
- [Configuration](#configuration)
- [Operations](#operations)
- [Support](#support)
- [Links](#links)
- [License](#license)

## Features

This repository builds and validates GlusterFS packages for RPM and DEB repositories.
It signs repository metadata and records package provenance.
It builds runtime images for supported distributions and records their validation results.
The release conductor coordinates builds, checks, and publication metadata.

## Requirements

Use Node.js 26 or later and npm 12 or later for repository validation.
Use Docker Engine for local container builds and smoke tests.

## Setup

Run `npm ci` from the repository root.
Copy `.env.example` to an untracked `.env` file to set local values.

## Usage

Read the [usage guide](docs/usage.md) for conductor commands and package workflows.
Read the [release notes](RELEASE_NOTES.md) for release history.
Browse published packages and records at [glusterfs.eliware.org](https://glusterfs.eliware.org/).

## Development

Read [AGENTS.md](AGENTS.md) before you change project files.
Read [the specifications index](specs/README.md) for maintained project requirements.
Read [the documentation index](docs/README.md) for pipeline, metadata, and operations guides.
Keep signing credentials and deployment settings outside the repository.

## Testing

Run `npm test` for aggregate validation.
Run focused tests with `npm test -- tests/path/to/example.test.mjs`.
Run `npm run lint`, `npm run audit`, and `npm run format:check` when those checks are required alone.

## Troubleshooting

Read [the troubleshooting guide](docs/troubleshooting.md) when a build or release check fails.
Check release logs and validation records before you retry a failed stage.

## Security

Keep signing keys, webhook secrets, and private deployment data out of Git.
Use operator-managed secret stores for credentials.

## Configuration

Copy `.env.example` to an untracked `.env` file for local settings.
Set publication paths, signing credentials, and notification values through operator-managed configuration.
Read [the metadata guide](docs/METADATA.md) before you change stored release records.

## Operations

Run `npm run conductor -- --help` to see local conductor options.
Use `--dry-run` to inspect a release plan before you start builds.
Read [the pipeline guide](docs/PIPELINE.md) before you operate the release conductor.

## Support

For help, questions, or to chat with the author and community, visit:

[![Discord](https://eliware.org/logos/discord_96.png)](https://discord.gg/M6aTR9eTwN)[![eliware.org](https://eliware.org/logos/eliware_96.png)](https://discord.gg/M6aTR9eTwN)

**[eliware.org on Discord](https://discord.gg/M6aTR9eTwN)**

## Links

- [Home Page](https://eliware.org)
- [GitHub Org](https://github.com/eliware)
- [GitHub Repo](https://github.com/eliware/glusterfs-packaging)
- [Bug Reports](https://github.com/eliware/glusterfs-packaging/issues)
- [Discord](https://discord.gg/M6aTR9eTwN)

## License

[MIT © Eliware](LICENSE)
