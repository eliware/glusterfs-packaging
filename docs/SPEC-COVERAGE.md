# Specification coverage

Use [the specifications](../specs/README.md) as the authority.

- Lane selection and checkpoints use `src/conductor/resolve-run/` and `src/package/validation/`.
- Storage guards and package Jobs use `src/conductor/package/jobs/`.
- Package checks use `src/package/smoke/` and `src/conductor/kubernetes/smoke/`.
- Signing uses `src/sign/`. Publication uses `src/publish/` and `src/write/`.
- Recovery uses `src/conductor/package/recover.mjs` and the publication queue.

Run the matching tests under `tests/`. See [usage](usage.md) for isolated checks.
