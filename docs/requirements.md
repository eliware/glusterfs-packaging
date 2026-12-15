# Requirements

## Development

Use Node.js 26 or later and npm. Run `npm ci` before you run repository checks.
Run `npm test` to check lint, formatting, dependencies, packaging, and tests.

Use Docker Engine for package smoke tests, Debian package builds, and local
runtime image builds. RPM package builds currently use the local RPM toolchain.

## Operations

Run the conductor on the packaging VM. It needs Node.js 26 or later, Docker,
the RPM build toolchain, and local checkouts for this repository and the
GlusterFS repository publication checkout. It needs network access for upstream
source and image base inputs, plus operator-managed signing and registry
credentials.

Keep signing keys, webhook secrets, registry credentials, and deployment
settings outside Git. See the [storage guide](CLUSTER-BOUNDARIES.md) for storage
responsibilities.
