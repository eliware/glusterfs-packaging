# [![eliware.org](https://eliware.org/logos/brand.png)](https://discord.gg/M6aTR9eTwN)

## @eliware/glusterfs-packaging [![License](https://img.shields.io/github/license/eliware/glusterfs-packaging)](https://github.com/eliware/glusterfs-packaging/blob/main/LICENSE) [![CI](https://github.com/eliware/glusterfs-packaging/actions/workflows/ci.yaml/badge.svg)](https://github.com/eliware/glusterfs-packaging/actions/workflows/ci.yaml)

Builds and validates GlusterFS packages and images, then records signed repository releases and provenance.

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
- [Support](#support)
- [Links](#links)
- [License](#license)

## Features

Build and validate GlusterFS packages for RPM and DEB repositories. Sign package repositories and record package provenance. Build runtime images and record validation results. The release conductor coordinates these steps.

**Keywords:** `build-pipeline`, `centos-stream`, `container-images`, `deb`, `debian`, `glusterfs`, `packaging`, `provenance`, `repository-signing`, `rpm`, `ubuntu`.

## Requirements

Use Node.js 26 or later and npm. Use Docker Engine for local image builds and container smoke tests.

## Setup

Run `npm ci` from the repository root. Package builds read configuration files under `config/` and allow process environment values to override them.

## Usage

Read the [conductor guide](docs/usage.md) for dry runs, live runs, and supported options. Browse published packages and release records at [glusterfs.eliware.org](https://glusterfs.eliware.org/). Read the [release notes](RELEASE_NOTES.md) for release history.

## Development

Read [AGENTS.md](AGENTS.md) before you change project files. Read the [specifications index](specs/README.md) for repository requirements. Use the [documentation index](docs/README.md) to find project guides.

## Testing

Run `npm test` for aggregate validation. Read AGENTS.md for focused test commands.

## Troubleshooting

Read the [troubleshooting guide](docs/troubleshooting.md) when a build or release check fails. Check the conductor state and lane logs before you retry a failed stage.

## Security

Keep signing keys, webhook secrets, registry credentials, and deployment settings outside Git. Use operator-managed secret stores for credentials.

## Configuration

Set conductor options through the process environment. Package builds read `config/` environment files and apply process environment values afterward. The project does not load a local `.env` file automatically.
Run `npm run conductor -- --help` to see conductor options and use `--dry-run` to inspect a release plan. The systemd unit runs its own dry-run preflight before a live release. Read the [pipeline guide](docs/PIPELINE.md) before you operate the conductor.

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
