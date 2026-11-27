# Metadata migrations

Metadata uses the latest schema migration version in its `metadata_version` field. This value is separate from the application package version.

When a release changes a metadata shape, add a migration named `<target-version>-<description>.mjs`. Export `async function migrate(document)` and return a complete migrated document without changing the input.

Metadata readers apply matching migrations in version order. They update the version marker after each migration and write the result atomically. Changes to application code without a metadata shape change do not require a migration.

Each migration must keep unrelated fields and return the same result for the same input. Add tests for its source shape and result shape.
