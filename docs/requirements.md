# Requirements

## Development

Use Node.js 26 or later and npm. Run `npm ci` before you run repository checks.
Run `npm test` to check lint, formatting, dependencies, packaging, and tests.

Use Docker Engine for local image builds and container smoke tests. The package
build workflows run on configured self-hosted GitHub Actions runners.

## Operations

Run the conductor on its configured operator host. The host needs the GitHub
CLI, Docker, access to workspace and publication storage, and operator-managed
credentials.

Keep signing keys, webhook secrets, registry credentials, and deployment
settings outside Git. See the [storage guide](CLUSTER-BOUNDARIES.md) for storage
responsibilities.
