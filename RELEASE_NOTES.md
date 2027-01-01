# Release Notes

## 27.0.17 — 2027-01-01

### Breaking changes

- Build only CentOS Stream 10 x86_64 RPMs. Remove Debian and Ubuntu packages, GlusterFS runtime images, registry repair and release cards.
- Replace separate workers with one conductor image. Remove the VM tools, archive readers, worker launchers and `verify:contexts` and `verify:recovery` scripts.
- Run one local `smoke-test` for each new candidate. Check package identity, hashes, required RPMs and headers. Remove package installation, FUSE tests and the second test after signing.
- Reject legacy catalogs, checkpoints and unsigned RPM directories. Require a verified conductor snapshot for publication.
- Remove the `--candidate` and `--repo` options.

### Migration

- Use `--candidate-path` and `--repo-path` for workspace and publication overrides.
- Start with an empty RPM repository and new state. GitOps must update the reader and writer together. Keep the previous tree and state together for rollback.
- Follow the [container guide](docs/CLUSTER-BOUNDARIES.md) for UID 10001, Landlock, storage and signing. Attach the private key at `/run/key/private.asc` with read-only access.
- Set `RPM_SIGNING_KEY` to the full fingerprint. Attach a writable memory volume at `/run/signing`.

### Changed

- Build the conductor from the root Dockerfile. Run stable before rolling without BuildKit or child Jobs.
- Restore separate checkouts and compiler caches to a 2 GiB RAM disk. Verify the output before switching cache generations.
- Keep stable, version and preview YUM paths and the public key. Use separate RPM generations, signed source records and signed repository metadata.
- Update the specifications and guides for RPM installation, configuration, operation and recovery.
- Separate compiler commands, signing options, run IDs, source selection, smoke checks, snapshot reads and publication checks. Consolidate regression tests.
- Update the package and conductor reference to 27.0.17. Align the description and keywords with RPM builds.
- Remove Puppeteer and the obsolete workflow exemption. Update indirect dependencies.

### Fixed

- Correct project names in the scope and release history. Update the index to describe the E-7001 guide.

- Include patch versions in stable release selection. Query only selected sources. If one lookup fails, let the other lane continue and report the failure.
- Reject invalid Lease timing and duplicate active holders. Check ownership after a conflict and stop renewal at expiry.
- Reject late compiler results and invalid readiness timeouts. Preserve signed RPMs when both signing paths name the same directory.

### Security

- Control compiler access with Landlock. Import the signing key into memory and verify its fingerprint.
- Require a full source commit for catalog publication. Keep logs and checkpoints outside the public tree.
- Ignore log paths in status reports. Read only regular report files without links. Exclude raw publication errors from lane reports and notifications.

## 27.0.16 — 2026-12-30

### Changed

- Update the package version and conductor image reference to 27.0.16.
- Check that the migration error reports version 27.0.16 for unsupported metadata.
- Update the indirect development dependency `electron-to-chromium` to 1.5.517.
- Separate GHCR audit output, GitHub credential lookup and log counting. Keep credential precedence and exit codes unchanged.
- Group the local image tests for smoke checks that pass or fail.

### Fixed

- Increase the package `attempt` after a confirmed failure. Require new smoke results and a new request ID.
- Use `/repo` for the Smoke-2 environment and the read-only volume.
- Stop image publication and checkpoint updates when the conductor loses authority. Reject late worker results.
- Check the Gluster source and directory for both conductor paths and all three builder paths before writes.
- Reject incorrect lane, writer and request markers. Repeat builder checks before export and workspace updates. Verify both conductor paths before package publication.
- Use `npm run verify:gluster` to test incorrect storage in isolation.

### Migration

- Allow positive `attempt` numbers in the Job name and both paths. Match each number to `ATTEMPT`.
- Set `GLUSTER_EXPECTED_SOURCE` on the conductor. Update [builder admission](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/PIPELINE.md#gluster-source-checks) before rollout.
- Verify the configured source and directory on every worker before retries.
- For [rollback](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/recovery.md#restore-the-previous-conductor), keep the schedule suspended. Version 27.0.15 lacks both source checks.

## 27.0.15 — 2026-12-30

### Changed

- Update the package version and conductor image reference to 27.0.15.
- Check that the migration error reports version 27.0.15 for unsupported metadata.
- Document [Kubernetes recovery](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/recovery.md#kubernetes-recovery) with pinned images and retained volumes after removal of the packaging VM.

### Fixed

- Reject invalid run IDs, request IDs and labels before smoke Jobs use workspace paths.

### Migration

- Supply run and request IDs as decimal strings. Follow the [label limits](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/PIPELINE.md#package-publication-and-recovery) for lanes, targets and stages.
- If a retry fails validation, correct the input source. Preserve the initial checkpoint and signed proof.

## 27.0.14 — 2026-12-30

### Changed

- Update the package version and conductor image reference to 27.0.14.
- Check the new package version in the migration test for unsupported metadata.

### Fixed

- Install the build dependencies in the Debian Bookworm and Ubuntu Noble images. Stable and rolling builds check dependencies without writing to the root filesystem.
- Report missing dependencies before compilation. Package Jobs no longer run `apt-get update` or `mk-build-deps --install`.

### Migration

- Build both [DEB builders](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/PIPELINE.md#debian-and-ubuntu-builders). Update the CronJob and admission policy with the new digests before rollout.

## 27.0.13 — 2026-12-30

### Breaking changes

- Scheduled RPM and DEB builds require [Kubernetes Jobs](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/PIPELINE.md#package-jobs). BuildKit workers continue to build container images.
- Version `27.0.12` cannot use Kubernetes package proofs. Keep compatible checkpoints for rollback.

### Added

- Each of the six lanes keeps a separate checkout and compiler cache on Gluster. Builders compile in RAM and use hard links for unchanged files across generations.
- The conductor runs at most three concurrent package Jobs. Each lane uses a separate Lease that blocks retries while the writer may remain active.
- The conductor image includes `tar` for package contexts. Offline checks cover launcher imports, cache hits and interrupted workspace updates.

### Changed

- The package and conductor image reference use `27.0.13`. The migration test checks the version in the diagnostic for newer metadata.
- The refactor separates worker settings, smoke checks, artifact hashes, signed provenance and checkpoint identity.
- Internal changes separate catalog selection, report revisions, archive checks, quota parsing and notification settings. The command names remain the same.

### Fixed

- `npm run verify:provenance` checks the supplied directory and reports failures. The command previously returned success without checking the record.
- The operator guides describe the package paths, offline diagnostics and recovery checks.

### Security

- Builders check Gluster mounts, lane identity and the context hash before compilation. The conductor authorizes one Pod for each request.
- Signed proofs link the run, Job, Pod and context hash. The conductor checks package files and hashes before signing.

### Migration

- Before rollout, configure the [namespace, permissions, volumes and lane markers](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/PIPELINE.md#gitops-prerequisites).
- Preserve [compatible BuildKit records](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/METADATA.md#package-checkpoint-compatibility). For pending candidates, verify the conductor revision before using the files again.
- Before rollback, stop all writers. Reconcile incomplete publication. Follow the [rollback guide](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/PIPELINE.md#verification-and-rollback).

## 27.0.12 — 2026-12-30

### Changed

- Update the package version and container reference to 27.0.12. Version 27.0.11 introduced the fix for missing log sanitizers in package builds.
- Separate local build settings, metadata migration loading and RPM smoke results from workflow coordination.
- Isolate image log redaction and hashing, package snapshot checks and final repository checks. The existing verification rules apply.
- Document [local settings](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/usage.md#configure-a-local-package-candidate), [worker cleanup](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/PIPELINE.md#buildkit-worker-exclusions) and [publication recovery](https://github.com/eliware/glusterfs-packaging/blob/v27.0.16/docs/recovery.md#check-a-failed-publication).
- Expand tests for Ubuntu settings, migration paths and signature failures.
- Update the indirect development dependency `electron-to-chromium` from 1.5.515 to 1.5.516.

## 27.0.11 — 2026-12-30

### Fixed

- Include the log sanitizer in new DEB and RPM contexts so Node.js can start package builds.
- Check new package and image contexts during offline recovery validation.

## 27.0.10 — 2026-12-30

### Changed

- Update the package version and container reference to 27.0.10.
- Pass shutdown signals from the container to the active conductor. Cancel active work once and remove handlers on exit.
- Keep the default Node.js error behavior and use shared warning handlers.
- Use the formatter from `@eliware/test` without a separate development dependency.
- Correct the settings template and document offline checks, Git maintenance as UID 10001 and [incomplete publication recovery](docs/recovery.md).

### Security

- Apply shared redaction to package and image logs before the conductor creates build proofs.

## 27.0.9 — 2026-12-30

### Fixed

- Create image log directories during recovery and report log failures without crashing the conductor.
- Preserve unfinished exports when BuildKit might write to them.
- Use the unnamed OCI archive for inspection, smoke staging and publication. Keep sanitized Skopeo diagnostics.

## 27.0.8 — 2026-12-30

### Fixed

- Supply filesystem operations for BuildKit image contexts and verify required labels when images contain other labels.
- Match historical image records with signed provenance and reject conflicting or duplicate records.
- Keep the package version after image failures and check previous requests before a new build.
- Preserve preview package metadata when recording images.
- Verify the saved image proof before a later run reuses a published image.
- Count only complete lanes in the summary and report the final run status.

## 27.0.7 — 2026-12-29

### Fixed

- Publish signed packages from the BuildKit root without copying private files into the repository.
- Verify package hashes, signatures and smoke results before publication.
- Keep the initial proof, version and run ID when a different conductor revision publishes a completed candidate.
- Use the active generation ID for the Git commit when the repository contains earlier generations.
- Read the RPM metadata digest from the signed candidate root.

## 27.0.6 — 2026-12-29

### Fixed

- Check the candidate manifest and package hashes before installation from the Debian pool or EL10 directory.
- Supply dependencies and FUSE tools in the images. Use local packages and signed repositories without external access.
- Sign package repositories in the candidate directory before Smoke-2.
- Preserve failed Smoke-1 requests and their files. Start a new request after the Job stops and cleanup succeeds.

## 27.0.5 — 2026-12-29

### Fixed

- Apply the Debian systemd patches to stable and rolling GlusterFS builds on Debian and Ubuntu.
- Preserve failed package requests and verify worker termination before a new build.
- Send the public report link only after publication succeeds. Identify failed runs by ID.

## 27.0.4 — 2026-12-29

### Fixed

- Check EL10 releases, source revisions and GlusterFS libraries against package metadata.
- Check all available workers before each pause. Wait at most one hour for active worker Leases.
- Send one failure summary to Discord without command output.
- Verify historical package links during indexing and final manifest checks.

## 27.0.3 — 2026-12-29

### Fixed

- Pass the resolved Node.js image and SHA-256 digest to BuildKit so package builds can start (#24).

### Changed

- Update the transitive dependencies `json-schema-traverse` to 1.1.0 and `minimatch` to 11.0.31.

## 27.0.2 — 2026-12-29

### Changed

- Set the package version to 27.0.2.
- Keep shared BuildKit worker Leases precreated and limit conductor access to `get` and `update` on named Leases.
- Use resourceVersion-conditional PUT updates for worker acquisition, renewal, exclusion, and release.
- Preserve worker Lease UIDs and unrelated metadata, and empty the holder identity after release.
- Check worker ownership again after update conflicts. Limit each Lease update to three attempts.
- Keep worker Lease ownership through export verification and reject output after ownership loss.
- Verify the signed release manifest and every indexed publication file after conductor metadata writes.
- Match image retries and recovery records to the saved build inputs and candidate digest.
- Resolve the latest stable GlusterFS tag by numeric version components.
- Report dry runs, skipped publication, and incomplete optional image results with accurate statuses.
- Update the transitive `minimatch` dependency to 11.0.30.
- Document shared worker Lease permissions, recovery, and the release verification flow.
- Document worker configuration, smoke settings, and optional path defaults for the conductor.

### Security

- Reject smoke Job environment values that override result identity fields.
- Keep worker Lease updates on named precreated objects and preserve unrelated metadata.

### Fixed

- Reject stale worker output after Lease ownership changes and stop builds when a worker Lease is missing.
- Require decimal request IDs and reject smoke Job settings that override result identity variables.
- Keep private command arguments out of retained command traces.
- Require complete Smoke-3 identity and image label proof for the exact staged digest before publication.
- Prevent failed lanes, unsuccessful image targets, and failed finalization from reporting release success.
- Verify catalog image provenance and base image identity against completed image results.
- Reject repository indexes that omit publication files before signing the release manifest.
- Reject conflicting BuildKit retry inputs and incomplete proof before publication or recovery writes.
- Reject unsafe archive directory entries and malformed or duplicate Debian package metadata.
- Keep temporary status files unique during concurrent writes.
- Remove failed smoke result directories and clean up Jobs after cancellation.

## 27.0.1 — 2026-12-28

### Changed

- Use Snowflake decimal strings for new run, request, smoke, Lease holder, and publication generation IDs. Keep historical UUID identities readable.
- Send conductor notifications to each distinct URL in one comma-delimited webhook environment variable. Use the fallback variable only when the primary list is empty.
- Run Kubernetes smoke Jobs without privileged mode and request the configured FUSE device with only the required capabilities.
- Keep dry runs read-only. Skip state writes, lock and Lease acquisition, Job creation, builds, publication, and notifications.
- Build scheduled RPM and DEB candidates directly with remote BuildKit. Remove retired RPM and DEB workflow files.
- Update the shared test and webhook dependencies to 27.0.0.
- Include the BuildKit v0.35.2 `buildctl` client in the conductor image.
- Load shared BuildKit worker Leases and mutual TLS file paths from `CONDUCTOR_BUILD_WORKERS_CONFIG_FILE` at startup.
- Resolve the package Node.js runtime tag to an immutable digest for each run.
- Record package build arguments and resolved base digests in direct BuildKit proof.
- Sanitize retained package build logs before hashing them.
- Remove Docker Buildx fallback from scheduled base image digest resolution.
- Build scheduled runtime images through remote BuildKit and export OCI archives.
- Stage runtime images in a separate private GHCR package with Skopeo, then verify their digest and provenance labels.
- Run Smoke-3 against the staged immutable image digest before release publication.
- Include Bash in Debian-family runtime images so restricted Smoke-3 Jobs can run their lifecycle script.
- Use lowercase eliware project names in reader-facing text.
- Remove the obsolete syntax-check command.
- Add platform keywords for CentOS Stream, Debian, and Ubuntu.
- Include Alma, Oracle, and Rocky in the supported platform keywords.
- Document environment variable names, defaults, and required status in `.env.example`.
- Send knit push and version tag events without deployment targets.
- Add a conductor container based on the shared CentOS Stream 10 Node.js 26 image.
- Set the conductor container Chrome path to the installed Chromium executable.
- Publish a versioned conductor image from the GHCR release workflow.
- Pull the clean live checkout after pushing staged changes.
- Document the unprivileged Kubernetes CronJob entrypoint for scheduled runs and keep systemd guidance scoped to existing packaging VM operation.
- Clarify that Docker Engine supports local image builds and isolated smoke checks, while scheduled package and image builds use remote BuildKit workers.
- Store conductor state under `CONDUCTOR_STATE_ROOT`, outside the publication checkout.
- Reject overlapping staging, live, workspace, state, log and scratch roots.
- Hold shared worker Leases through export verification and cancel BuildKit clients after Lease loss.
- Exclude a worker when an interrupted BuildKit command leaves termination uncertain. Require an operator to confirm termination before removing the Lease marker.
- Compare local and remote Git history before retrying a repository push. Verify the remote branch before synchronizing the live checkout.
- Preserve uncertain image publication identity and verify the remote digest and signed proof before resuming provenance work.
- Run Smoke-1 in isolated restricted Jobs with a configured FUSE device.
- Run Smoke-2 and Smoke-3 in isolated Kubernetes Jobs with read-only candidate mounts.
- Use remote BuildKit and a private GHCR package for Kubernetes image checks.
- Include runtime Dockerfiles and assets in the conductor image.
- Read the packaging revision from the release checkout without a runtime Git checkout.

### Security

- Verify candidate archive identity, contents, and hashes against archive limits before extraction.
- Preserve GitHub authorization only for allowed API redirects and reject HTTP redirects.
- Reject duplicate provenance paths and external publication URLs.
- Keep Kubernetes API tokens out of Smoke-1 Jobs.

### Fixed

- Include the required Python patch in the conductor image so package build contexts work in all six lanes.
- Pass and verify the exact target OS ID through every Smoke-3 launcher.
- Require a new passing Smoke-3 record for the exact image request, retry number, target, and digest before publication.
- Preserve image request identity across retries and reject incomplete Kubernetes Job identity annotations.
- Keep FUSE paths under `/scratch` for Kubernetes smoke Jobs.
- Reject BuildKit worker configurations that give one endpoint or Lease to multiple workers.
- Store verified image labels for the pinned digest in Smoke-3 validation records.
- Compare all eight observed Smoke-3 identity fields before publication and recovery.
- Normalize worker DNS names and reject ambiguous TCP endpoint components.
- Use shared scratch paths for Kubernetes Smoke-2 mounts and bricks.
- Initialize missing Smoke-3 checks after image labels and the staged digest pass.
- Reject outer validation and saved build identity mismatches before publication and during recovery.
- Require each BuildKit record to match the candidate lane, request identity, retry number, inputs, and digest.
- Pass RPM and DEB launcher validation through the shared result writer.
- Validate every direct BuildKit proof field, recompute input hashes, and compare the packaging revision before publication or recovery writes.
- Reject nested Smoke-3 label checks that conflict with the candidate digest.
- Reject invalid repository backup retry counts.
- Remove stale files when staging package source workspaces.
- Remove an acquired Kubernetes Lease when renewal setup fails.
- Stop container smoke checks after 30 minutes.
- Preserve the latest lane checkpoint when a lane fails.
- Validate smoke Job paths before creating result directories.
- Encode Kubernetes namespace paths when reading smoke logs.
- Keep the newest local backup if a new generation cannot be installed.
- Keep smoke results when Kubernetes log access fails.
- Keep smoke paths and run identity fixed when adding environment values.
- Require a full SHA-256 image digest during final validation.
- Keep duplicate catalog records in newest-first order.
- Keep RPM checksum input order stable.
- Require a Debian changelog version header before package builds.
- Keep image publication working with registry ports.
- Keep existing backup generations when a backup update fails.
- Include the final candidate bundle in the readiness manifest.
- Check candidate archive names, depth, and entry count before extraction.
- Keep package catalog entries separate by suite and package version.
- Compare published image records with the lane target, candidate, and source commit.
- Read failed smoke Job logs after the conductor signal aborts.
- Check Lease expiry with the API clock.
- Update conductor image guidance with the matching version tag rule.
- Clean package source checkouts before staging workspace files.
- Set the conductor result from current run outcomes.
- Keep writable smoke results outside candidate paths.
- Reject candidate archives with invalid data boundaries.
- Preserve package versions and candidate IDs during catalog rebuilds.
- Bound Kubernetes API requests during smoke Jobs and Lease renewals.
- Refresh Lease timestamps before a takeover.
- Reject workflow redirects with request bodies to other origins.
- Describe Smoke-2 as a Kubernetes Job in the pipeline guides.

## 27.0.0 — 2026-12-27

### Changed

- Update the shared test and webhook dependencies to 27.0.0.
- Use lowercase eliware project names in reader-facing text.
- Remove the obsolete syntax-check command.
- Add platform keywords for CentOS Stream, Debian, and Ubuntu.
- Include Alma, Oracle, and Rocky in the supported platform keywords.
- Document environment variable names, defaults, and required status in `.env.example`.
- Send knit push and version tag events without deployment targets.
- Add a conductor container based on the shared CentOS Stream 10 Node.js 26 image.
- Set the conductor container Chrome path to the installed Chromium executable.
- Publish a versioned conductor image from the GHCR release workflow.
- Pull the clean live checkout after pushing staged changes.
- Clarify that Kubernetes CronJob guidance describes a planned runtime while the systemd unit remains the operator entrypoint.
- Store conductor state under `CONDUCTOR_STATE_ROOT`, outside the publication checkout.
- Reject overlapping staging, live, workspace, state, log and scratch roots.
- Build RPM and DEB package candidates with protected GitHub Actions workflows and remote BuildKit.
- Hold a Kubernetes Lease during conductor runs and cancel active package workflows after Lease loss.
- Run Smoke-1 in isolated privileged Jobs.
- Run Smoke-2 and Smoke-3 in isolated Kubernetes Jobs with read-only candidate mounts.
- Use a remote Buildx builder and a private staging registry for Kubernetes image checks.
- Include runtime Dockerfiles and assets in the conductor image.
- Read the packaging revision from the release checkout without a runtime Git checkout.

### Security

- Verify candidate archive identity, contents, and hashes against archive limits before extraction.
- Preserve GitHub authorization only for allowed API redirects and reject HTTP redirects.
- Reject duplicate provenance paths and external publication URLs.
- Keep Kubernetes API tokens out of Smoke-1 Jobs.

### Fixed

- Reject invalid repository backup retry counts.
- Remove stale files when staging package source workspaces.
- Delete the saved package workflow request when GitHub rejects the request.
- Fail package workflows when Buildx cleanup fails.
- Remove an acquired Kubernetes Lease when renewal setup fails.
- Stop container smoke checks after 30 minutes.
- Find package workflow runs by exact request ID across result pages.
- Preserve the latest lane checkpoint when a lane fails.
- Validate smoke Job paths before creating result directories.
- Encode Kubernetes namespace paths when reading smoke logs.
- Keep the newest local backup if a new generation cannot be installed.
- Keep smoke results when Kubernetes log access fails.
- Keep smoke paths and run identity fixed when adding environment values.
- Require a full SHA-256 image digest during final validation.
- Keep duplicate catalog records in newest-first order.
- Keep RPM checksum input order stable.
- Require a Debian changelog version header before package builds.
- Keep image publication working with registry ports.
- Keep existing backup generations when a backup update fails.
- Reject package workflow format and target combinations that have no supported builder.
- Include the final candidate bundle in the readiness manifest.
- Check candidate archive names, depth, and entry count before extraction.
- Stop workflow run pagination when its timeout or cancellation signal fires.
- Keep package catalog entries separate by suite and package version.
- Compare published image records with the lane target, candidate, and source commit.
- Read failed smoke Job logs after the conductor signal aborts.
- Check Lease expiry with the API clock.
- Update conductor image guidance with the matching version tag rule.
- Clean package source checkouts before staging workspace files.
- Set the conductor result from current run outcomes.
- Keep writable smoke results outside candidate paths.
- Reject candidate archives with invalid data boundaries.
- Preserve package versions and candidate IDs during catalog rebuilds.
- Bound Kubernetes API requests during smoke Jobs and Lease renewals.
- Refresh Lease timestamps before a takeover.
- Reject workflow redirects with request bodies to other origins.
- Describe Smoke-2 as a Kubernetes Job in the pipeline guides.

## 24.0.0 — 2026-12-21

### Changed

- Update the shared test and webhook dependencies to 24.0.0.
- Install Puppeteer with production dependencies for release-card rendering. Set `CHROME_BIN` if Chrome uses a different path.
- Select the highest stable GlusterFS version from the supported release tags.

### Fixed

- Preserve catalog images from other versions and source commits when an image build fails.
- Reject incomplete package validation and unknown lane selections.
- Record the RPM metadata digest after signing.
- Publish validated results from incomplete runs and remove expired Debian and Ubuntu previews.
- Remove stale Linux locks when the operating system assigns the PID to a different process.
- Preserve the backup source and close command logs when a command cannot start.
- Skip the Debian shell patch when both GlusterFS scripts use Bash.

## 20.1.0 — 2026-12-18

### Changed

- Update the shared test and webhook dependencies.
- Limit the test harness glob and minimatch dependencies.
- Remove internal export paths and their launchers. Use the conductor CLI to run the pipeline.

### Fixed

- Remove incomplete conductor and publication locks when owner initialization fails.
- Guard stale publication lock recovery against overlapping attempts.

## 19.0.0 — 2026-12-15

### Changed

- Build RPM and DEB candidates on the packaging VM with local Docker builders.
- Keep source checkouts and compiler caches on disk. Copy them to memory for builds and sync caches after compilation passes.
- Run Smoke-2 against signed local package candidates. Build runtime images from the signed publication checkout and its signing key.
- Resolve moving OS tags for each run and use the resolved digest for the image build.
- Run the daily systemd timer at 14:00 UTC. The systemd unit checks inputs before it starts a live run.
- Store public checkpoints and release records beside the artifacts. Omit local paths from record fields and registry tokens from command traces.
- Remove the remote package build workflows from the release path. Repository CI checks source changes separately.

### Fixed

- Reject unresolved source commits and incomplete package or image validation before reusing checkpoints.
- Retry repository pushes on unchanged runs after a push failure.
- Prevent overlapping lock recovery and stop waiting when a stage lock has no owner.
- Continue pending candidates by run identifier. Read private build log paths for cleanup.
- Make three attempts when GHCR image pushes fail.

## 16.0.0 — 2026-12-03

### Added

- The repository follows eliware conventions 16.0.0 and uses `eliware-test` 16.0.0.
- The documentation covers setup, package use, configuration, operations, and troubleshooting.
- The project separates source modules, launchers, development scripts, tests, fixtures, documentation, and specifications.
- The tests match source modules and enforce full coverage in all four categories.
- The conductor records execution traces for packaging stages and reports subprocess failures with useful details.
- CI runs six package build jobs in parallel and validates published repository consistency.
- The build workflow matches dispatched runs by title and UUID.

### Changed

- The package manifest and lockfile use version 16.0.0 and current declared dependencies.
- Prettier uses version 3.10.2.
- The conductor reuses completed Debian package candidates for image builds and preserves their metadata and provenance paths.
- The publication pipeline serializes repository metadata updates, commits repository changes only after success, and uses Git snapshots for publication.
- Saved conductor state and publication data use configured volume paths.
- A no-change run performs read-only checks and does not modify release data.
- Metadata schema versions are tracked independently from the package version.
- The catalog and release reports include package, image, and validation details.
- RPM signing and metadata validation occur before smoke validation and publication.
- The HTTP application runs as the separate `gluster-http` package.
- The README links to runnable examples and standard documentation indexes.

### Fixed

- The guides list publication error logs and stale-lock checks.
- The repository indexer includes paths in filesystem error messages and logs optional metadata read errors.

- The DEB package workflow uses the existing `bin/build-debs.mjs` launcher.
- The RPM builder, conductor, and APT signing launchers reference modules at their current paths.
- Catalog rebuilds read older failure records.
- Publication logs stay out of provenance assets.
- RPM previews publish at their expected paths, and reports resolve local assets correctly.
- The conductor creates publication log directories before writing logs.
- Build workflows preserve ccache files without copying source ownership or timestamps.
- Debian builds check that both shell patch targets exist before applying the rolling-source workaround.
- The pipeline tracks moving operating-system base image tags and uses compatible test tools.
- Debian image builds use available package candidates.
- The conductor passes wrapped provenance writers to image lanes so RPM image builds complete.
- Release reports load the brand image from the repository assets directory.
- The systemd unit uses the current checkout, and package build workflows send requests from tracked paths.
- Docker Hub quota checks process missing response headers.
- Package checkpoint matching preserves reused candidates, and final publication checks run after catalog reconciliation.
- Optional image failures do not invalidate completed package lanes.
- Unchanged conductor runs complete as no-ops without modifying state.
- Repository publication uses distribution-specific preview metadata paths and avoids misplaced Debian metadata.
- RPM signing works in noninteractive runs, and package retention follows the candidate policy.
- Repository and image publication preserve candidate integrity and validate reused package checkpoints.
- The test suite blocks network access and covers lane publication and package regressions.

## 0.1.0 — 2026-08-18

### Added

- The first release builds reproducible RPM and DEB packages for EL10, Debian 12, and Ubuntu 24.04.
- The release conductor checks upstream inputs, schedules six package lanes, and publishes signed repositories.
- Package and image checks validate installs, daemon behavior, volume operations, repository metadata, and provenance.
- Runtime images support RPM and DEB systems and record image digests and validation results.
- The catalog records release manifests, package provenance, image provenance, and validation reports.
- The public site provides repository browsing, setup guides, image examples, release details, and health checks.
- The project documents its pipeline, metadata contracts, operations, and release boundaries.
