# E-7001 directive coverage

This guide links each directive to its implementation and regression checks.
Unit tests use isolated fixtures and mocks for external services.

## E-7001.0

Implementation:

- `src/conductor/start-run.mjs`
- `src/conductor/dependencies/defaults.mjs`
- `src/conductor/resolve-run/dependencies.mjs`

Regression coverage:

- `tests/conductor/start-run.test.mjs`
- `tests/conductor/resolve-run/dependencies.test.mjs`
- `tests/conductor/acquire-run-lock.test.mjs`

## E-7001.1

Implementation:

- `src/conductor/initialize.mjs`
- `src/conductor/execute-run-workflow.mjs`
- `src/discord-notifier/delivery.mjs`

Regression coverage:

- `tests/conductor/initialize.test.mjs`
- `tests/conductor.test.mjs`
- `tests/discord-notifier/delivery.test.mjs`
- `tests/conductor/complete/notification.test.mjs`

## E-7001.2

Implementation:

- `src/conductor/resolve-run/inputs.mjs`
- `src/conductor/resolve-run/upstream.mjs`
- `src/base-image-inputs/resolve-digests.mjs`

Regression coverage:

- `tests/conductor/resolve-run/inputs.test.mjs`
- `tests/conductor/resolve-run/upstream.test.mjs`
- `tests/conductor/resolve-run/base-images.test.mjs`

## E-7001.3

Implementation:

- `src/lane-config/build.mjs`
- `src/conductor/run/lane.mjs`
- `src/conductor/execute-run-workflow.mjs`

Regression coverage:

- `tests/conductor/resolve-run/lanes.test.mjs`
- `tests/conductor/run/lane.test.mjs`
- `tests/conductor.test.mjs`

## E-7001.4

Implementation:

- `src/conductor/workers/config.mjs`
- `src/conductor/workers/request.mjs`
- `src/conductor/workers/buildctl.mjs`

Regression coverage:

- `tests/conductor/workers/config.test.mjs`
- `tests/conductor/workers/request.test.mjs`
- `tests/conductor/workers/buildctl.test.mjs`

## E-7001.5

Implementation:

- `src/conductor/workers/reserve.mjs`
- `src/conductor/kubernetes/lease.mjs`
- `src/conductor/kubernetes/lease/exclude.mjs`
- `src/conductor/kubernetes/renewal.mjs`

Regression coverage:

- `tests/conductor/workers/reserve.test.mjs`
- `tests/conductor/kubernetes/lease/shared-worker.test.mjs`
- `tests/conductor/kubernetes/lease.test.mjs`
- `tests/conductor/kubernetes/lease/exclude.test.mjs`
- `tests/conductor/kubernetes/renewal.test.mjs`
- `tests/conductor/run/image/buildkit.test.mjs`
- `tests/conductor/run/image/export.test.mjs`

## E-7001.6

Implementation:

- `Dockerfile`
- `src/conductor/run/package/job.mjs`
- `src/conductor/package/jobs/execute.mjs`
- `src/conductor/package/jobs/manifest.mjs`
- `src/conductor/package/jobs/monitor.mjs`
- `src/conductor/package/jobs/policy.mjs`
- `src/conductor/package/jobs/queue.mjs`
- `src/conductor/package/build-context.mjs`
- `src/conductor/workers/buildctl.mjs`
- `containers/package-job.sh`
- `containers/save-workspace.sh`
- `containers/workflow-package-build.Dockerfile`

Regression coverage:

- `tests/conductor/run/package/job.test.mjs`
- `tests/conductor/package/jobs/execute.test.mjs`
- `tests/conductor/package/jobs/manifest.test.mjs`
- `tests/conductor/package/jobs/monitor.test.mjs`
- `tests/conductor/package/jobs/policy.test.mjs`
- `tests/conductor/package/jobs/queue.test.mjs`
- `tests/conductor/package/build-context.test.mjs`
- `tests/conductor/workers/buildctl.test.mjs`

## E-7001.7

Implementation:

- `src/conductor/workflow/candidate-files.mjs`
- `src/conductor/run/package/buildkit/complete.mjs`
- `src/conductor/run/package/buildkit/verify/output.mjs`

Regression coverage:

- `tests/conductor/workflow/candidate-files.test.mjs`
- `tests/conductor/run/package/buildkit/complete.test.mjs`
- `tests/conductor/run/package/buildkit/verify/output.test.mjs`

## E-7001.8

Implementation:

- `src/conductor/run/image/buildkit.mjs`
- `src/conductor/run/image/buildkit/identity.mjs`
- `src/conductor/run/image/buildkit/smoke.mjs`
- `src/conductor/image/buildkit/complete.mjs`
- `src/conductor/image/buildkit/context.mjs`
- `src/conductor/image/inspect-oci.mjs`
- `src/conductor/image/publish-oci.mjs`
- `src/conductor/kubernetes/stage-image.mjs`

Regression coverage:

- `tests/conductor/run/image/buildkit.test.mjs`
- `tests/conductor/run/image/buildkit/identity.test.mjs`
- `tests/conductor/run/image/buildkit/smoke.test.mjs`
- `tests/conductor/image/buildkit/complete.test.mjs`
- `tests/conductor/image/buildkit/context.test.mjs`
- `tests/conductor/image/inspect-oci.test.mjs`
- `tests/conductor/image/publish-oci.test.mjs`
- `tests/conductor/kubernetes/stage-image.test.mjs`
- `tests/conductor/kubernetes/verify-private-ghcr.test.mjs`

## E-7001.9

Implementation:

- `src/conductor/kubernetes/smoke/job.mjs`
- `src/conductor/kubernetes/smoke/job/identity.mjs`
- `src/conductor/kubernetes/smoke/input-validation.mjs`
- `src/package/smoke/paths.mjs`

Regression coverage:

- `tests/conductor/kubernetes/smoke/job.test.mjs`
- `tests/conductor/kubernetes/smoke/job/identity.test.mjs`
- `tests/conductor/kubernetes/smoke/input-validation.test.mjs`
- `tests/package/smoke/paths.test.mjs`

## E-7001.10

Implementation:

- `src/conductor/kubernetes/run-smoke-job.mjs`
- `src/conductor/kubernetes/lifecycle.mjs`
- `src/conductor/package-smoke-runner.mjs`
- `src/package/smoke/installed/lifecycle.mjs`
- `src/package/smoke/container/process.mjs`
- `src/package/smoke/paths.mjs`

Regression coverage:

- `tests/conductor/kubernetes/run-smoke-job.test.mjs`
- `tests/conductor/kubernetes/lifecycle.test.mjs`
- `tests/conductor/package-smoke-runner.test.mjs`
- `tests/package/smoke/installed/lifecycle.test.mjs`
- `tests/package/smoke/container/process.test.mjs`
- `tests/package/smoke/paths.test.mjs`

## E-7001.11

Implementation:

- `docs/PIPELINE.md`

The guide records the Kubernetes v1.38.0 observation and requires separate admission and runtime checks before upgrades.

## E-7001.12

Implementation:

- `src/conductor/run/package/buildkit/proof.mjs`
- `src/conductor/image/buildkit/proof.mjs`
- `src/sign/build-proof.mjs`
- `src/verify/build-proof.mjs`

Regression coverage:

- `tests/conductor/run/package/buildkit/proof.test.mjs`
- `tests/conductor/image/buildkit/proof.test.mjs`
- `tests/sign/build-proof.test.mjs`
- `tests/verify/build-proof.test.mjs`

## E-7001.13

Implementation:

- `src/metadata/io/read.mjs`
- `src/metadata/migrations/migrate.mjs`
- `src/conductor/prepare-lane/package.mjs`

Regression coverage:

- `tests/metadata/io/read.test.mjs`
- `tests/metadata/migrations/migrate.test.mjs`
- `tests/conductor/prepare-lane/package.test.mjs`
- `tests/conductor/write/package/provenance-record.test.mjs`

## E-7001.14

Implementation:

- `src/conductor/validate-publication-stages.mjs`
- `src/conductor/final-validation.mjs`
- `src/conductor/complete/lane/package.mjs`
- `src/conductor/complete/lane/image.mjs`
- `src/conductor/image/buildkit/complete.mjs`

Regression coverage:

- `tests/conductor/validate-publication-stages.test.mjs`
- `tests/conductor/final-validation.test.mjs`
- `tests/conductor/complete/lane/package.test.mjs`
- `tests/conductor/complete/lane/image.test.mjs`
- `tests/conductor/image/buildkit/complete.test.mjs`

## E-7001.15

Implementation:

- `src/publish/candidate.mjs`
- `src/publish/candidate/filesystem/generation-record.mjs`
- `src/conductor/commit-publication.mjs`
- `src/publication/lock.mjs`

Regression coverage:

- `tests/publish/candidate.test.mjs`
- `tests/publish/candidate/filesystem/generation-record.test.mjs`
- `tests/conductor/commit-publication.test.mjs`
- `tests/publication/lock.test.mjs`

## E-7001.16

Implementation:

- `src/conductor/stage/checkpoints.mjs`
- `src/conductor/package/workflow-checkpoints.mjs`
- `src/conductor/prepare-lane/package.mjs`
- `src/conductor/run/image/buildkit/identity.mjs`
- `src/conductor/cleanup-run.mjs`

Regression coverage:

- `tests/conductor/stage/checkpoints.test.mjs`
- `tests/conductor/package/workflow-checkpoints.test.mjs`
- `tests/conductor/prepare-lane/package.test.mjs`
- `tests/conductor/run/image/buildkit/identity.test.mjs`
- `tests/conductor/cleanup-run.test.mjs`

## E-7001.17

Implementation:

- `src/conductor/run/package/job.mjs`
- `src/conductor/run/image/buildkit/identity.mjs`
- `src/conductor/image/buildkit/complete.mjs`
- `src/conductor/image/publish-oci.mjs`
- `src/conductor/image/reconcile-publication.mjs`
- `src/conductor/select-lane-image-jobs/recovery-identity.mjs`
- `src/conductor/select-lane-image-jobs/verify-build-proof.mjs`
- `src/conductor/select-lane-image-jobs.mjs`
- `src/conductor/select-lane-image-jobs/checkpoint.mjs`
- `src/conductor/select-lane-image-jobs/pending-publication.mjs`
- `src/commit-publish-repository.mjs`
- `src/commit-publish-repository/git-history.mjs`
- `src/conductor/cleanup-run.mjs`

Regression coverage:

- `tests/conductor/run/package/job.test.mjs`
- `tests/conductor/run/image/buildkit/identity.test.mjs`
- `tests/conductor/image/buildkit/complete.test.mjs`
- `tests/conductor/image/publish-oci.test.mjs`
- `tests/conductor/image/reconcile-publication.test.mjs`
- `tests/conductor/select-lane-image-jobs/recovery-identity.test.mjs`
- `tests/conductor/select-lane-image-jobs/verify-build-proof.test.mjs`
- `tests/conductor/select-lane-image-jobs.test.mjs`
- `tests/conductor/select-lane-image-jobs/checkpoint.test.mjs`
- `tests/conductor/select-lane-image-jobs/pending-publication.test.mjs`
- `tests/commit-publish-repository.test.mjs`
- `tests/commit-publish-repository/git-history.test.mjs`
- `tests/conductor/cleanup-run.test.mjs`

The conductor image copies `patches/` into `/app`. A local image check assembled package contexts for all six package targets from that image filesystem.

Smoke-3 tests send generated Job results through collection, writing, and validation for all six targets.
RPM and DEB launcher tests verify the recorded label digest against the candidate digest.
Recovery checks the durable run ID and rejects missing or unsupported direct build providers.
Final checks verify every BuildKit field, recalculate its input hash, and compare its packaging revision with the conductor revision before publication or provenance writes.
Tests reject eight record mutations and nested label conflicts across both writer paths for all six targets.

Retry tests preserve request IDs, increment retry counts, and stop when an earlier export or proof needs recovery.

Kubernetes smoke tests verify complete Job annotations and keep FUSE paths inside `/scratch`.
Worker configuration tests reject endpoint and Lease conflicts in both directions.

## Smoke results and external checks

✅ Docker Engine 29.10.2 smoke checks passed for CentOS Stream 10 RPM and Debian 12 DEB installs.
Both runs checked GlusterFS startup, FUSE mounts, file operations, and cleanup.
Issue 19 records the results and validation details.

The smoke runs used public stable package repositories and disposable containers.
The RPM run skipped signature checks, and the DEB run used the trusted local repository fallback.
Automated tests cover provenance and signature validation separately.

Kubernetes API, admission, device allocation, and connected runner checks require the target cluster.
Local checks cannot confirm those results.
