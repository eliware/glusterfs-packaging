# Requirements

## Development

Use Node.js 26 or later and npm. Run `npm ci` before you run repository checks.
Run `npm test` to check lint, formatting, dependencies, packaging, and tests.

Use Docker Engine for RPM and DEB builds, package smoke tests, and runtime
image builds. Install the RPM repository tools on the packaging VM.

## Operations

Run the conductor on the packaging VM. It needs Node.js 26 or later, Docker,
RPM repository tools, and local checkouts for this repository and the
GlusterFS repository publication checkout. It needs network access for upstream
source and image base inputs, plus operator-managed signing and registry
credentials.

Install Google Chrome for release-card rendering. Set `CHROME_BIN` to its executable path if it differs from `/usr/bin/google-chrome`.
Install production dependencies with `npm ci --omit=dev` before running the conductor.

Keep signing keys, webhook secrets, registry credentials, and deployment
settings outside Git. See the [storage guide](CLUSTER-BOUNDARIES.md) for storage
responsibilities.
