# Metadata format policy

Each packaging metadata file has a top-level `metadata_version` field. This field identifies the latest schema migration. It is separate from the application version in `package.json` and the inner `schema` field.

Versioned metadata includes the catalog, package and image records, generation records, conductor checkpoints, repository indexes, release manifests, and provenance records.

Readers reject unknown, missing, legacy, or newer metadata versions. When a metadata shape changes, add an ordered migration under `src/metadata/migrations/`. Name each migration for its target package version. Readers run each matching migration, update the version marker, and write the result atomically.

Application releases without a metadata shape change do not require a migration. They keep the current metadata marker. Readers also reject the legacy `meta_version` name. Required fields cannot use empty or null values.

## Module ownership

- `src/metadata/version/` defines and checks the metadata version.
- `src/metadata/io/` reads metadata and writes migrations atomically.
- `src/validation-schema/` checks validation records.
- `src/image/checkpoint.mjs` checks when image checkpoints can be used again.
- Provenance modules create signed release records.
- Catalog modules create and combine package and image records.
- Repository index modules create browsable indexes.
- Final validation checks related release artifacts before a run ends.

The conductor coordinates metadata writers and validators. Do not let HTTP handlers or build lanes update shared release metadata.

## Package checkpoint compatibility

Version `27.0.13` accepts existing signed BuildKit package proofs that pass the candidate checks.
For a pending candidate, the packaging commit must match the current conductor revision.
New scheduled package builds use `provider: kubernetes`. Image builds continue to use BuildKit.
The provider identifies the build process. It does not change the metadata version.

The conductor saves the pending request before it submits the Job.
Before the builder can write, the conductor records the Job and Pod identifiers in `package_candidate.job`.
The signed proof includes `inputs.job.run_id`, `job_uid`, `pod_uid` and `bundle_sha256` in the same object.
The hash identifies the packaging context. The run ID must match the candidate run.

If a request lacks proof of termination, follow [package recovery](PIPELINE.md#package-recovery).
Keep the initial proof with each candidate. See [rollback](PIPELINE.md#verification-and-rollback) before restoring an older conductor.

## Image checkpoint inputs

Each `checkpoint.images[distribution]` entry describes one published image. It records the image's own source commit, package candidate, moving base tag, resolved tag digest, OS identifier, provenance path, published reference, and immutable digest.

Store the moving base tag separately from its resolved digest. Do not use a package lane's base image for an image checkpoint. Before using an image checkpoint again, compare its inputs, package candidate, source commit, published digest, and provenance record.

## Final release verification

Write the release report and final conductor metadata before regenerating the repository index.
The signed release manifest records the final catalog, repository index, and publication files.

Before reporting success, verify the manifest signature and generation.
Verify the manifest hashes for the final catalog and repository index.
Verify that every publication file appears in the index and manifest with its exact byte count and SHA256 hash.
If any check fails, stop before the conductor reports success or commits the repository checkout.

For each completed image, compare the catalog digest, reference, target platform, package candidate, and source commit with the image result.
Also compare the image provenance link, package provenance link, base image, and base image digest.
