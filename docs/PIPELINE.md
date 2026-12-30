# GlusterFS packaging pipeline

This guide describes the Kubernetes conductor and the current repository status.

## Package publication and recovery

Package Jobs write DEB packages under `pool/` and indexes under `dists/`. They write RPM packages and `repodata/` at the candidate root.
The publisher checks the signed proof, package manifest and smoke results before it copies public files into a temporary directory.
It removes signatures from disposable RPM copies to compare the initial hashes. It preserves the signed files for publication.
The repository excludes build logs, private records and work directories.

Keep smoke run IDs and request IDs as decimal strings.
Use 1 to 63 ASCII characters for each lane, target and stage.
Start and end each value with a letter or digit.
Use only letters, digits, periods, underscores and hyphens between those characters.

The conductor rejects invalid fields before it constructs the candidate path or submits a smoke Job.
If validation fails, compare the inputs with the initial request and checkpoint.
Correct the input source. Do not rewrite saved identities or signed proof.

For a `smoke2-passed` checkpoint, the conductor locates the candidate by its initial run ID and lane.
The signed proof and saved results must match the source, package version, build request and initial conductor revision.
If a check fails, preserve the checkpoint and candidate for inspection.

## Image recovery

After an image failure, the conductor keeps the published preview version if the source commit matches.
A new run uses new image requests. The conductor checks the previous request and stops if a result, export or proof requires inspection.

The conductor checks the signed image provenance before it reuses a checkpoint.
The catalog can store the commit in `source.commit` or `source_commit`. Both values must match if both fields exist.
The final summary counts complete lanes separately from the overall run status.

### Image build recovery

The conductor creates the log directory when it reuses a package checkpoint.
If a log fails during a build, the conductor excludes the worker and preserves the export.
Verify that the worker stopped before you archive an uncertain export.
The conductor checks the single image in each OCI archive without assuming a tag.
If Skopeo reports multiple images, reject the archive. Check the exporter.

Run `npm run verify:recovery -- IMAGE` with a local conductor image.
The check uses Docker Buildx, tar and the image's Skopeo binary.
It substitutes a local process for the remote worker and local directories for both registries.

## Release lanes

The conductor resolves `CONDUCTOR_NODE_RUNTIME_IMAGE` once for each run. Each package Job uses the Node.js image by SHA-256 digest.

The pipeline has six package lanes:

- `epel10-stable` builds RPM packages for CentOS Stream 10.
- `epel10-rolling` builds RPM previews for CentOS Stream 10.
- `debian-stable` builds DEB packages for Debian 12 bookworm.
- `debian-rolling` builds DEB previews for Debian 12 bookworm.
- `ubuntu-stable` builds DEB packages for Ubuntu 24.04 noble.
- `ubuntu-rolling` builds DEB previews for Ubuntu 24.04 noble.

## Package Jobs

The conductor queues at most three package Jobs. Each Job uses a new request ID and output directory.
A dedicated Lease named `lane-<lane>` protects each of the six lanes. It has no automatic expiry.
The conductor records the Job and Pod UIDs before it grants write access to one Pod.

Each builder restores the clean checkout and one compatible compiler cache into RAM.
It fetches the requested commit and creates a separate Git worktree for patches.
It compiles and creates repository metadata in that worktree and its RAM workspace.
After checking the output, it copies candidate files into `exchange/` and verifies the copy.
It saves a new generation with rsync and hard links for unchanged files.
It switches `current` atomically, keeps the previous generation and writes the `complete` marker last.

The conductor waits for terminal Job and Pod status. It checks the writer, output paths, sizes, hashes and package metadata before signing.
The signed proof records the Kubernetes provider, both UIDs, run ID and bundle hash.
Existing BuildKit records keep their initial proof format.
Smoke-1, signing, Smoke-2 and image publication keep their existing order.

### GitOps prerequisites

Complete [GitOps #189](https://github.com/eliware/gitops-k8s/issues/189) before enabling scheduled package Jobs.

- Create the `glusterfs-build` namespace and the `glusterfs-builder` `ServiceAccount`.
- Grant the conductor create, get and delete access to Jobs and lane Leases in that namespace.
- Allow the conductor to list Pods and read their logs.
- Provide image pull access through the `ServiceAccount`. Keep API tokens and publication secrets outside builders.
- Map `glusterfs-builds` to `/mnt/pvc/glusterfs-packaging/builds` and `glusterfs-build-exchange` to the existing `exchange/` directory.
- Give UID and GID 10001 access to the lane directories and `exchange/` paths.
- Write the exact lane ID to `.lane` inside each lane directory.
- Use the `workspaces` subdirectory in `exchange/`. Verify shared Gluster visibility across workers before rollout.
- Enforce the approved volumes, subpaths, images and `ServiceAccount` at admission. Deny unrelated claims, host paths and unapproved credentials.
- Select Linux amd64 nodes with the worker label and no disk paging. Check that the mounts report `fuse.glusterfs`.
- Confirm support for `podReplacementPolicy: Failed` and hard links in a lane.

The builder mounts its lane at `/lane`. The Job mounts only its own input and output directories from `exchange/`.
The builder checks all three paths and verifies the bundle hash before it runs the packaging scripts.
The conductor has no access to the six saved checkouts.

One 2 GiB memory volume serves `/workspace`, `/tmp` and `/var/tmp`. The cache target is 512 MiB.
Each builder requests two CPUs and 2 GiB of memory. The limits are four CPUs and 4 GiB.
The Job deadline is one hour. Kubernetes retries are disabled.

### Gluster source checks

Set `GLUSTER_EXPECTED_SOURCE` on the conductor to the approved literal source, such as `storage.example.invalid:/volume`.
The conductor requires this variable and has no default. Use the GitOps inventory. Do not copy the source from a checkpoint or the current filesystem.
The conductor passes the source and the decimal run ID as `GLUSTER_EXPECTED_SOURCE` and `GLUSTER_RUN_ID` to each builder.

Require one literal value for each variable in the admission policy.
Reject missing, duplicate or indirect values. Reject `valueFrom` and `envFrom` for these variables.

Compare the source with the approved value. Match the run ID to the input path.
Match `LANE` to the lane path. Match `REQUEST_ID` and `ATTEMPT` to the Job name.

Check these roots under `/glusterfs-packaging` in `/proc/self/mountinfo`.
Require one exact `fuse.glusterfs` record for each path with the approved source and no other filesystem inside that path.

- The conductor uses `exchange/workspaces` at `CONDUCTOR_WORKSPACE_ROOT` and `exchange/results` at `CONDUCTOR_SMOKE_RESULT_ROOT`.
- The builder uses `builds/<lane>` at `/lane`.
- The builder reads `exchange/workspaces/<run>/<job>/input` at `/input`.
- The builder writes to `exchange/workspaces/<run>/<job>/output` at `/exchange`.

The conductor checks both roots before writes to `exchange/` and again before package publication.
Require `R_OK` and `X_OK` on all five paths. Require `W_OK` on each path except `/input`.
Attach `/input` as a read-only volume. Use regular files with one link and no trailing newline for all three markers.

- Store exactly `LANE` in `/lane/.lane`.
- Store exactly `IDENTITY` in `/exchange/request`. Use 64 lowercase hexadecimal characters.
- Store exactly `JOB_UID:POD_UID` in `/input/writer` with one literal colon between the values.

The builder first checks all three mounts and the lane and request markers.
It requires tmpfs at `/workspace` and waits for the writer marker.
Before work starts, it repeats the storage checks and verifies all three markers.
The builder checks storage again before it exports files, saves a generation or writes the final marker.

If a check fails, stop retries. Preserve the checkpoints, Leases, generations and files in `exchange/`.
Verify each worker and the admission policy before [recovery](recovery.md#kubernetes-recovery).
A saved success record cannot replace a storage check.
Keep forced builds paused until GitOps verifies the guard.

### Debian and Ubuntu builders

Use `containers/debian-bookworm-builder.Dockerfile` for Debian and `containers/ubuntu-noble-builder.Dockerfile` for Ubuntu.
Each image provides the build dependencies for both stable and rolling packages.
If the packaging archive changes, compare its `Build-Depends` list with both recipes.
Build the two images independently from the repository root.

The builder checks the adjusted `debian/control` with `dpkg-checkbuilddeps` before `dpkg-buildpackage`.
If the check reports missing packages, update the affected recipe. Build the image again. Test both lanes with empty workspaces.
Keep UID 10001 and the read-only root. Do not install dependencies in a running Job.

After approval, record each published digest.
Match `DEBIAN_BUILDER_IMAGE` and `UBUNTU_BUILDER_IMAGE` in the CronJob to the digests in the admission policy.
Verify both pins before rollout. The conductor workflow does not publish the builder images.

### Verification and rollback

Run `bash scripts/verify-package-jobs.sh 27.0.6` with the three matching local builder images.
The offline fixture compiles a small C file and creates RPM and DEB packages.
It checks cache hits, unchanged files and interruptions on both sides of the generation change.
On Linux, run `npm run verify:gluster` as UID 10001 with Node.js 26, Bash and writable `/dev/shm`.
With `strace`, use `npm run verify:gluster -- --trace` to check for file writes in all six lanes.
The checks use temporary files and synthetic storage records.

Use `npm run verify:contexts` to check real launchers and missing imports without compilation.

After rollout approval, run three concurrent cold builds on distinct nodes.
Measure all six lanes and repeat real compilation on different workers.
Record elapsed time, cache hits, rsync bytes, peak workspace usage and peak memory.
Measure checkpoint skips separately. Check ARC holders and exclusions before and after package and image builds.

If a writer may remain active, stop retries. Preserve its Lease, Job, `exchange/` data and checkpoints.
Confirm termination on the node before removing any lock. Match the Job and Pod UIDs against the checkpoint.
For operator recovery, include the exact checkpoint `job` object in the [recovery record](#package-recovery).
If a generation fails verification, restore the previous verified pointer only after all writers stop.

Before rollback, follow [the suspension and recovery procedure](recovery.md#restore-the-previous-conductor).
Version 27.0.15 lacks the Gluster source checks. Keep forced builds paused.

### Historical BuildKit rollback

These steps apply only to the earlier migration from `v27.0.12`.
For a rollback to `v27.0.12`, keep the schedule suspended.

1. Stop new requests. Confirm that no package Job, smoke Job or image build can write.
2. Reconcile any [incomplete publication](recovery.md) before reverting the conductor.
3. Preserve the current checkpoints, signed proofs, files in `exchange/` and both generations of each lane.
4. Check that the previous BuildKit workers can build packages and images.
5. After approval, have GitOps restore the recorded image digest for `v27.0.12` with compatible settings.
6. Use only checkpoints that match the restored conductor and the verified publication state.

Version `27.0.12` expects BuildKit package proofs. Do not rename the provider or edit a signed record.
If no compatible checkpoint exists, keep the lane stopped for reconciliation.
A conductor rollback does not change remote Git or registry state.

## Required runtime

The Kubernetes CronJob runs `bin/conductor/container-entrypoint.mjs` as UID 10001.
The entrypoint starts `bin/conductor/service.mjs`. GitOps controls the CronJob and its schedule.
Recovery uses Kubernetes and retained volumes.

Build the conductor image from the repository Dockerfile on `ghcr.io/eliware/centos10-node26:latest`.
The Dockerfile includes the pinned BuildKit v0.35.2 `buildctl` client.
Use the same Node.js digest for all package Jobs in a run.
Use the matching `vMAJOR.MINOR.PATCH` image tag for conductor releases.
Keep publication separate from deployment.

Run the conductor as an unprivileged Kubernetes CronJob.
Attach separate staging and live checkouts, durable state, logs, and disposable scratch.
Keep signing keys, GitHub tokens, registry credentials, and runtime state outside Git.
Keep the conductor and BuildKit workers unprivileged.
Give the conductor access to the Kubernetes API token and CA certificate.
Grant the conductor permission to manage its separate execution Lease and create, read, and delete smoke Jobs.

Grant Kubernetes `get` and `update` on only the three named shared worker Leases.

Create each shared worker Lease before starting the conductor.
Do not grant the conductor permission to create, patch, or delete shared worker Leases.

Set `CONDUCTOR_BUILD_WORKERS_CONFIG_FILE` to a JSON file with each worker endpoint, Lease, retry limit, TLS server name, and certificate paths.
Attach worker certificates to the conductor as read-only files.

Run a [package Job](#package-jobs) for each changed package lane.
Give each request a separate context and empty output directory.
For each image build, reserve one shared BuildKit worker through its existing Kubernetes Lease.
Use PUT with the current `resourceVersion` for every worker Lease update.
Preserve each worker Lease UID and unrelated metadata.

If a worker Lease is missing, stop builds on that worker and report the configuration error.
After a resourceVersion conflict, read the Lease again and check ownership before retrying.

Require mutual TLS for the worker endpoint.
Verify conductor and worker Leases before each build and before accepting output.
If the conductor Lease or worker Lease expires, cancel the build.

Include only the required source files and lane configuration in each context.
Record the resolved builder and Node runtime digests and every build argument in the proof.
Sanitize retained build logs before recording their hash.
Reject unsafe output files and enforce byte, entry, and directory depth limits before reading.

Verify every package hash in the conductor.
Promote the complete candidate atomically before recording its checkpoint.
Release the worker after verified export, before smoke checks.
If export or ownership verification fails, remove incomplete output and keep the worker reserved until safe release or expiry.
On release, empty `holderIdentity` so ARC and Node.js Packaging can use the worker.

Connect the smoke PVC at `CONDUCTOR_WORKSPACE_ROOT` in the conductor.
Set `CONDUCTOR_WORKSPACE_PVC_SUBPATH` to the matching directory inside that PVC.
Smoke Jobs read candidate files from that PVC path without copying them.

Attach each Job, path, and result to the full identity: run, lane, request, `attempt`, `distribution`, stage, source commit, and candidate digest.
Reject any result with a missing or mismatched identity field.

Run FUSE smoke checks in short-lived Jobs on isolated disposable workers. Set `CONDUCTOR_SMOKE_NODE_SELECTOR` to a JSON object that selects eligible workers.
Set `CONDUCTOR_SMOKE_FUSE_DEVICE` to the allocated `domain/resource` device name. Request one device for every Job.

Disable API token mounts in smoke Jobs. Set `privileged` and privilege escalation to false. Use the `RuntimeDefault` seccomp profile.

Drop all capabilities before adding `SYS_ADMIN` and `DAC_OVERRIDE`. Keep UID 0 and both capabilities inside the GlusterFS container.

Give each Job read-only candidate data and local scratch for volume bricks and FUSE paths.
Start `glusterd`, create a volume, attach it through FUSE, test file operations, then clean up.
Test cleanup after timeout and cancellation.
Do not provide smoke Jobs with signing keys, production storage, or live checkout access.

## Current implementation status

The repository contains the conductor image, its versioned release workflow, separate webhook reporting, root validation, and staging push with direct live pull.
The conductor image uses the shared `centos10-node26:latest` base and runs as UID 10001.
The conductor creates package Jobs in the `glusterfs-build` namespace.
The conductor validates candidate identity, output paths, file limits, and hashes before promotion.

The conductor holds a Kubernetes Lease and cancels an active BuildKit client when authority expires.
After Lease loss, the conductor rejects late image results and blocks new publication, provenance writes and image checkpoint updates.
A write in progress may succeed. Before retrying, [reconcile remote state](recovery.md#kubernetes-recovery).
Smoke-1 uses short-lived Kubernetes Jobs on disposable workers.
The Jobs disable API token mounts and attach candidate files read-only.

In Kubernetes, Smoke-2 copies signed packages into a separate workspace for each target.
The Job mounts that copy read-only at `/repo` and sets `PACKAGE_DIR=/repo`.
Smoke-3 tests the runtime image by digest in a separate Job before GHCR publication.
Outside Kubernetes, both checks use the local container runtime.

Only image builds reserve remote BuildKit workers.
Image builds export OCI archives and use Skopeo for private GHCR staging and release publication.
Smoke-3 receives the staged image by immutable digest and runs in a restricted Kubernetes Job.
Local commands keep the Docker Engine image pipeline and separate smoke checks.

Kubernetes guidance says `CAP_SYS_ADMIN` conflicts with disabled privilege escalation.
In Kubernetes v1.38.0, the validation check compares the literal `CAP_SYS_ADMIN` value.
The v1.38.0 server accepted `SYS_ADMIN` and rejected `CAP_SYS_ADMIN` when escalation was disabled.
Three workers mounted FUSE with both required capabilities, active seccomp, and `NoNewPrivs: 1`.
Limit those results to the tested workers and Kubernetes version.
Check admission and runtime behavior on each worker before a cluster or runtime upgrade.

## Configure BuildKit and GHCR staging

Use the default container entrypoint for scheduled runs.
The release build reads the detached Git `HEAD` without copying Git metadata into the image.
For a branch build, pass the full commit with `--build-arg CONDUCTOR_SOURCE_REVISION=<sha>`.
If you override the revision at runtime, match the full commit to the deployed image.

1. Set `CONDUCTOR_BUILD_WORKERS_CONFIG_FILE` to a JSON file outside Git.
2. Give each worker an ID, TCP endpoint, namespace, Lease name, TLS server name, and approved BuildKit image digest.
3. Set Lease expiry, renewal interval, retry count, and retry interval for each worker.
4. Set absolute paths for the trusted CA, client certificate, and client key.
5. Set `CONDUCTOR_SMOKE_REGISTRY_REPOSITORY` to a separate private package under `ghcr.io/eliware`.
6. Set `CONDUCTOR_GHCR_AUTH_FILE` to a Skopeo auth file outside Git.
7. Set `GHCR_TOKEN_FILE` to a GitHub token file with package read access.
8. Give the conductor write access and smoke workers pull access to the staging package.
9. Verify private visibility before every Skopeo copy or retry.
10. Verify the staged manifest and digest before a smoke Job uses the image.

Use this worker entry as the shape for each configured worker:

```json
{
  "id": "buildkit-a",
  "endpoint": "tcp://buildkit-a.example.org:1234",
  "namespace": "packaging",
  "leaseName": "buildkit-a",
  "serverName": "buildkit-a.example.org",
  "builderDigest": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "leaseDurationSeconds": 90,
  "renewEveryMs": 30000,
  "maxAttempts": 4,
  "retryDelayMs": 1000,
  "caFile": "/run/secrets/buildkit/ca.pem",
  "certFile": "/run/secrets/buildkit/client.pem",
  "keyFile": "/run/secrets/buildkit/client-key.pem"
}
```

Replace every example endpoint, digest, namespace, Lease name, and path with the approved worker values.
Store certificate files as read-only files outside Git.

## Worker scheduling and failures

The conductor checks each eligible worker before it waits. Active Leases keep requests in the queue for at most one hour.
Cancellation stops the wait. The conductor skips excluded workers.

BuildKit writes command output to private logs. The conductor sends one failure summary with the run ID when available.
The conductor sets `CONDUCTOR_SERVICE_CHILD=1` internally. Omit this optional variable for direct runs.

The conductor checks the full EL10 release and the rolling commit prefix.
The index and final manifest include historical package directories through relative links into matching `.generations` paths.

## BuildKit worker exclusions

After a failed export, the conductor releases the worker if it knows that the build stopped.
The conductor keeps uncertain package Jobs and their lane locks for recovery.
For an image export, it preserves the incomplete archive if termination remains uncertain.
An incomplete archive does not prove success.
Read the [publication recovery guide](recovery.md) before you retry.

The conductor excludes a worker when an interrupted BuildKit command leaves termination uncertain.
It records the exclusion with a conditional PUT on the existing worker Lease.
The worker Lease keeps that exclusion after its holder stops renewing.
Keep the worker excluded until an operator confirms that the prior build stopped.

If you confirm that the prior build stopped, read the Lease and preserve its UID, resourceVersion, and unrelated metadata.
Remove only the exclusion marker and replace the complete Lease with a resourceVersion-conditional PUT.
Use `kubectl get lease -n <namespace> <lease-name> -o yaml` and `kubectl replace -f <lease-file>` for that update.
Do not use `kubectl annotate` because it sends PATCH.
Keep the exclusion while the prior BuildKit process may run.

Scheduled image builds use BuildKit OCI exports and Skopeo for staging, publication, and recovery.
Use a request-specific staging tag in the private package.
Keep staging tags outside release packages.
Verify package visibility before each staging copy and retry.
Verify the destination digest and immutable provenance labels before Smoke-3.
Stop when visibility is unknown or the staging package matches a release package.

Local checks cover the same-image offline operation and the unchanged default startup path.
No Kubernetes development environment exists, so local tests cannot prove Kubernetes API behavior.

The rollout checklist must verify all six package lanes, private registry access, and the full image matrix.
The rollout checklist must also verify connected Smoke-2 and Smoke-3.
Verify the [recovery pins and volumes](recovery.md#kubernetes-recovery) before rollout.

## State and recovery

Store checkpoints, lock files, and status files under `CONDUCTOR_STATE_ROOT`.
Store disposable build data under `CONDUCTOR_WORKSPACE_ROOT` and `CONDUCTOR_SCRATCH_ROOT`.
Store Smoke-1 result files under `CONDUCTOR_SMOKE_RESULT_ROOT`.
Store logs under `CONDUCTOR_LOG_ROOT`.
Use `PUBLISH_ROOT` for staging and `GLUSTER_LIVE_REPOSITORY_ROOT` for the live checkout.
Keep all configured roots separate.

Refresh the Kubernetes Lease during each run.
When Lease refresh fails, cancel active BuildKit clients and reject late results.
Reconcile uncertain results before retrying a failed or interrupted build.
Preserve valid checkpoints and reject state that does not match without overwriting it.

## Offline smoke tests

Build the EL10, Debian Bookworm and Ubuntu Noble package builders.
Set `RPM_BUILDER_IMAGE`, `DEBIAN_BUILDER_IMAGE` and `UBUNTU_BUILDER_IMAGE` to the new GHCR references with SHA-256 digests.
The images supply FUSE tools and runtime dependencies without GlusterFS packages.
Smoke-1 checks the file list and hashes against the digest from the conductor.
Smoke-2 uses signed local repositories.
Smoke-3 uses the installed tools.

Build `containers/el10-smoke.Dockerfile` with each `BASE_IMAGE` from `config/alternate-os-smoke.json`.
Set `SMOKE_IMAGE_ROCKY_10`, `SMOKE_IMAGE_ALMALINUX_10` and `SMOKE_IMAGE_ORACLE_LINUX_10` to the matching GHCR references with digests.
Keep outbound access disabled.
For local tests, set `SMOKE_NETWORK` to an internal Docker network with no external route.
Use `SMOKE_IMAGE_CENTOS_STREAM_10`, `SMOKE_IMAGE_DEBIAN_BOOKWORM` and `SMOKE_IMAGE_UBUNTU_NOBLE` for local Smoke-2 images.

After a Smoke-1 failure, the conductor waits for the terminal Job condition and checks for active and terminating pods.
After cleanup succeeds, it archives the request and preserves the signed candidate.
A timeout or cleanup failure blocks automatic recovery.

## Package recovery

The conductor records failed requests in `package_failures` after the worker stops and before publication starts.
A new build uses a new request ID and the current conductor revision.
For the same lane and source commit, the conductor adds one to the highest recorded `attempt`.
The first build uses `attempt=1`. The conductor counts matching failures and the published build for that source in the lane checkpoint.
Each build requires new smoke results.

In the admission policy, require `ATTEMPT` to match `^[1-9][0-9]*$`.
Require `package-<request>-<attempt>` in the Job name and both paths in `exchange/`.
Reject zero, leading zeros and an `ATTEMPT` value that differs from the Job name.
The `--force` option cannot resolve an uncertain request.

Use this procedure only for a failed lane with a pending build and no accepted package checkpoint.
If the request contains a build or validation, preserve the candidate for separate inspection.
If any package or image publication remains pending, follow the [publication recovery guide](recovery.md).

Inspect the Job, Pod, lane Lease and build logs.
Verify that the build stopped and that publication did not start.
Check the candidate directory, staging history and live history.
If records conflict or remain incomplete, keep the request pending.
Preserve all files and records from incomplete publication.

If publication started, follow the [publication recovery guide](recovery.md).
Do not create a failed build record for an incomplete publication.

After you verify that publication did not start, archive the lane directory outside the workspace.
Preserve the files and their permissions.
The conductor blocks recovery while `$CONDUCTOR_WORKSPACE_ROOT/<candidate_run_id>/<lane_id>` exists.

After verification, create `$CONDUCTOR_STATE_ROOT/recovery/<request_id>-<attempt>.json` in the protected state directory.
Copy `lane_id`, `request_id`, `attempt`, `candidate_run_id`, `source_commit` and `conductor_revision` from the pending request.
If the pending request contains `job`, copy the full object without changes.
If the request lacks `job`, omit it from the recovery record.
Keep the same JSON types.

Set `status` to `"failed"`, `worker_terminated` to `true` and `publication_started` to `false`.
The conductor checks the record before it archives the failed request.

The conductor stages reports under the run ID.
Failed runs show the ID without a link.
The conductor sends the link after the repository script succeeds.

## Staging and live checkouts

The Git step commits staging changes, verifies the push and updates the clean live checkout.
Readers may see files change during the live pull.
Use the [publication recovery guide](recovery.md) for storage settings, ownership checks and retry decisions.

## Development checks

Run local tests with `npm test`.
Use disposable Git remotes and checkouts for push and pull tests.
Use disposable registries for image tests.
Use local scratch and disposable workers for FUSE tests.
Do not use production credentials, live settings, the live cluster or GitOps.

## Scope boundaries

This repository maintains package builds, signed repositories, runtime images, and release records.
It does not manage infrastructure, credentials, schedules, deployments, cutover, backups, or rollback.
Keep GitOps, ARC and cluster changes in their owning repositories or systems.
Publication does not deploy an image.
