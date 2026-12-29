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

Build and validate GlusterFS packages for RPM and DEB repositories. Sign package repositories and record provenance. Build runtime images for CentOS Stream, Rocky, AlmaLinux, Oracle Linux, Debian, and Ubuntu. The release conductor coordinates these steps.

**Keywords:** `alma`, `build-pipeline`, `centos-stream`, `container-images`, `deb`, `debian`, `glusterfs`, `oracle`, `packaging`, `provenance`, `repository-signing`, `rocky`, `rpm`, `ubuntu`.

## Requirements

Use Node.js 26 or later and npm. Use Docker Engine only for local image builds and isolated container smoke checks.

## Setup

Follow the [local host setup](docs/usage.md#prepare-a-local-host) to install production dependencies and prepare the conductor.

## Usage

Read the [conductor usage guide](docs/usage.md) for release checks, operation, and supported options. Browse published packages and release records at [glusterfs.eliware.org](https://glusterfs.eliware.org/). Read the [release notes](RELEASE_NOTES.md) for release history.

## Development

Read [AGENTS.md](AGENTS.md) before you change project files. Read the [specifications index](specs/README.md) for repository requirements. Use the [documentation index](docs/README.md) to find project guides.

## Testing

Run `npm test` for aggregate validation. Run `npm run lint`, `npm run audit`, and `npm run format:check` for focused checks.

## Troubleshooting

Read the [troubleshooting guide](docs/troubleshooting.md) when a build or release check fails.

## Security

Keep signing keys, webhook secrets, registry credentials, and deployment settings outside Git. Follow the [local host guide](docs/usage.md#prepare-a-local-host).

## Configuration

Use the [environment reference](.env.example) for command-specific options. The conductor reads its process environment and does not load `.env` automatically.

For a scheduled conductor run, set `CONDUCTOR_BUILD_WORKERS_CONFIG_FILE` to a JSON file. The conductor requires this variable and provides no default. Keep worker certificates and credentials outside Git.

The conductor uses these optional path defaults:

- `PUBLISH_ROOT`: `/var/eliware/glusterfs-repository`.
- `CONDUCTOR_STATE_ROOT`: `/var/lib/gluster-packaging/conductor`.
- `CONDUCTOR_WORKSPACE_ROOT`: `/var/lib/gluster-packaging/workspaces`.
- `CONDUCTOR_LOG_ROOT`: `/var/log/gluster-packaging`.
- `CONDUCTOR_SCRATCH_ROOT`: `/var/tmp/gluster-packaging`.
- `CONDUCTOR_SMOKE_RESULT_ROOT`: `/var/lib/gluster-packaging/smoke-results`.

Read the [local host guide](docs/usage.md#prepare-a-local-host) for configuration behavior.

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

[MIT © eliware](LICENSE)
