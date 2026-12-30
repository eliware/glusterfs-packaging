# Build logs and provenance

The pipeline guide defines the release sequence. This guide lists log and provenance paths and explains how to check release records.

## Record paths

Package candidates and builder logs go in the configured lane workspace. Builders write logs to each lane's `logs/` folder. The conductor removes temporary candidates and logs after package publication passes. Failed candidates stay available until an operator runs workspace cleanup.

Each candidate can also contain `logs/publication.log`. Read this file when a
lane reports a package publication failure. It records signing output and the
publisher's detailed error.

Package provenance sits beside its repository. Image provenance uses this path:

```text
metadata/runs/<conductor-run>/<lane>/<distribution>/
  provenance.json
  provenance.json.asc
  checksums.sha256
  assets/
    container-validation.json
    image-build-log
```

The run folder can also contain a release report. Public records store URLs and hashes. They do not store local paths or secret environment data.

## Provenance writers

- `bin/write-package-provenance.mjs` hashes the package tree and validation records.
- `bin/write-provenance.mjs` hashes each listed file and writes a checksum list.
- `bin/verify-provenance.mjs` checks file sizes, hashes, the checksum digest, and signatures.
- `bin/write-release-manifest.mjs` signs a manifest of the catalog, index, and published files.

The conductor writes package records before package publication. It writes image records before image publication. Package records contain source details, package version, repository URLs, and smoke results. Package provenance can include a build log asset. Image records link an immutable image digest to package provenance and container checks.

## Signing and checks

Signing uses the configured release key. Keep private keys, passphrases, registry credentials, storage paths, and environment dumps out of records. Unsigned records require the explicit development override. Release publication requires signatures.

Run the verifier from the repository root. Replace the example path with the directory that contains the signed record.

```sh
npm run verify:provenance -- /path/to/provenance-directory
```

The verifier fails when a file is missing or changed, a checksum differs, or a signature check fails.

## Publication checkpoints

Before a package checkpoint can be reused, verify its candidate, Smoke-1, Smoke-2, provenance, signatures, repository metadata, and published path. Image checkpoints also require image output, Smoke-3, immutable labels, an image digest, and the package provenance link.

The conductor changes catalogs, indexes, manifests, and checkpoints through one publication queue. A failed lane keeps its last passed checkpoint. Other lanes can complete their work on their own.

Published checkpoints store a candidate run identifier for pending work. The conductor combines the workspace root and run identifier to find the candidate.
The conductor omits local paths and error details from published state. Check the conductor Pod logs and retained private logs for failure details.

## Retention and seed restore

Published release records stay with their repository generation. Rolling previews follow the configured retention limit. The conductor snapshot script commits and pushes the published tree. Git history stores prior tree states. Keep signing keys and runtime credentials outside the repository.

The guarded seed restore command returns the publication tree, conductor state, and lane workspaces to seed data. It keeps lane caches unless an operator enables cache cleanup. The command removes generated packages, metadata, provenance, candidates, and run history. It keeps source code and unrelated images.

## Log limits

The workspace keeps builder logs for active or failed work. Package cleanup removes temporary builder logs after the candidate record and provenance inputs are prepared. Image provenance can include an image build log when the local builder returns its path.
