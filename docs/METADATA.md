# Metadata format policy

Each packaging metadata file has a top-level `metadata_version` field. This field identifies the latest schema migration. It is separate from the application version in `package.json` and the inner `schema` field.

Versioned metadata includes the catalog, package and image records, generation records, conductor checkpoints, repository indexes, release manifests, and provenance records.

Readers reject unknown, missing, legacy, or newer metadata versions. When a metadata shape changes, add an ordered migration under `src/metadata/migrations/`. Name each migration for its target package version. Readers run each matching migration, update the version marker, and write the result atomically.

Application releases without a metadata shape change do not require a migration. They keep the current metadata marker. Readers also reject the legacy `meta_version` name. Required fields cannot use empty or null values.

## Module ownership

- `metadata/version.mjs` defines the current metadata version.
- `metadata/io.mjs` reads metadata and writes updates atomically.
- `serialization.mjs` formats timestamps and JSON.
- `validation-schema.mjs` checks metadata structures.
- `src/image/checkpoint.mjs` checks when image checkpoints can be used again.
- Provenance modules create signed release records.
- Catalog modules create and combine package and image records.
- Repository index modules create browsable indexes.
- Final validation checks related release artifacts before a run ends.

The conductor coordinates metadata writers and validators. Do not let HTTP handlers or build lanes update shared release metadata.

## Image checkpoint inputs

Each `checkpoint.images[distribution]` entry describes one published image. It records the image's own source commit, package candidate, moving base tag, resolved tag digest, OS identifier, provenance path, published reference, and immutable digest.

Store the moving base tag separately from its resolved digest. Do not use a package lane's base image for an image checkpoint. Before using an image checkpoint again, compare its inputs, package candidate, source commit, published digest, and provenance record.
