# Publication recovery

Use this guide when a package, image or Git operation may have succeeded before a later failure.
Before a manual retry or rollback, ask GitOps to confirm that the schedule is suspended.
Preserve checkpoints, candidate files, build proofs and both checkouts.
Do not start a second conductor during recovery.

## Kubernetes recovery

Use the approved GitOps revision for the last run that passed.
Compare the resources under `apps/glusterfs-packaging/base/` with the release record.

1. In `cronjob.yaml`, verify that `configure-workers` and `conductor` use the same conductor digest.
2. Compare `RPM_BUILDER_IMAGE`, `DEBIAN_BUILDER_IMAGE` and `UBUNTU_BUILDER_IMAGE` with the allowed images in `build-policy.yaml`.
3. In `storage.yaml`, check that all seven `PersistentVolume` resources specify `Retain`.
4. Verify each claim, `mountPath` and `subPath` before any writer starts.

The conductor uses `glusterfs-packaging-private` for state and logs and `glusterfs-packaging-exchange` for workspaces and results.
The claims `glusterfs-packaging-staging` and `glusterfs-packaging-live` hold separate Git checkouts.
Build and smoke Jobs use `glusterfs-build-exchange` and `glusterfs-smoke-exchange` for shared files.
The claim `glusterfs-builds` holds the build workspaces.

If a `mountPath` or digest differs, stop. Do not replace a claim or initialize an empty workspace.
The retention policy does not verify the data.

## Identify the last completed step

1. Record the run ID, request IDs, attempts, source commits and conductor revision.
2. Check the conductor lock, publication lock, worker Leases, Jobs and processes for active writers.
3. If ownership or termination remains uncertain, stop. Keep the locks and exports.
4. Compare the run report with the signed manifest, package indexes, catalog and registry digests.
5. Check each lane separately. A failed final report does not imply that all writes failed.

If no publication started, use the [package recovery procedure](PIPELINE.md#package-recovery).
If a package generation exists, preserve its version, URLs, signatures and history.
For each image, compare the immutable digest and signed provenance with the request and saved result.
If proof conflicts or a registry write remains uncertain, stop before you copy the image again.
Use [image recovery](PIPELINE.md#image-recovery) for pending requests.
Do not use `--force` to repeat completed writes.

## Check a failed publication

The conductor verifies the build proof in a temporary snapshot before it stages package files.
For RPM, it verifies the checksum and repository signatures. It removes signatures from temporary package copies to compare sizes and hashes with the build outputs.
For DEB, it verifies the detached signature and compares the signed InRelease content with Release.

If a snapshot check fails, preserve the initial candidate and its signed proof.
Do not replace the proof or modify the packages to force a match.

After signing, the conductor verifies the manifest signature, generation, catalog hash and index hash.
It compares indexed files and directories with the publication tree. It follows approved links to historical generations.
It checks file sizes and hashes against both the index and the manifest.

If the final check fails, compare staging with the remote branch before you retry.
A valid signature alone does not prove that the index covers every file.
If a push succeeded, check both Git checkouts before you repeat any publication step.

## Maintain both Git checkouts

Set `PUBLISH_ROOT` and `GLUSTER_REPOSITORY_ROOT` to the same staging checkout.
Both default to `/var/eliware/glusterfs-repository` when unset.
Set `GLUSTER_LIVE_REPOSITORY_ROOT` to the separate live checkout, for example `/var/eliware/glusterfs-live`.
An empty live path skips synchronization.
Set `CONDUCTOR_REPOSITORY_COMMIT_SCRIPT` to `/app/bin/commit-publish-repository.mjs` for the container Git step.
An empty script path skips that step.

Use UID 10001 and GID 10001 for Git maintenance on both mounts.
Set the Kubernetes volume group (`fsGroup`) to 10001.
Do not run Git as root. Root can create files that prevent later fetches.

Use these checks in a maintenance shell with both checkout paths set.
The example assumes remote `origin` and branch `main`.
If the deployment overrides those names, use `REPOSITORY_GIT_REMOTE` and `REPOSITORY_GIT_BRANCH`.

```sh
id -u
id -g
```

Both commands must print `10001`. If a value differs, stop.

```sh
for root in "${GLUSTER_REPOSITORY_ROOT:?}" "${GLUSTER_LIVE_REPOSITORY_ROOT:?}"; do
  git --no-optional-locks -C "$root" status --porcelain=v1 || exit 1
  git -C "$root" symbolic-ref --short HEAD || exit 1
  git -C "$root" rev-parse HEAD || exit 1
  git -C "$root" ls-remote --exit-code origin refs/heads/main || exit 1
  for item in .git .git/objects .git/refs/heads .git/logs/refs/heads \
    .git/FETCH_HEAD .git/index .git/COMMIT_EDITMSG .git/ORIG_HEAD .git/logs/refs/heads/main; do
    file="$root/$item"
    if test -e "$file"; then
      stat -c '%u:%g %a %n' "$file" || exit 1
      test -w "$file" || exit 1
    fi
  done
done
```

Check the Git directories for write access because Git creates temporary locks.
The previous repair left both `.git/FETCH_HEAD` files at `10001:10001` with mode `0644`.
If access fails, ask GitOps to correct the affected paths before you retry.
For a fetch test, use disposable copies of both Git directories with the same permissions.
Run `git fetch origin main` two times in each copy as UID 10001.
After each fetch, verify the commit in `FETCH_HEAD` and check write access.

## Retry only the incomplete step

The Git script stages every change with `git add --all`.
It does not validate the generation.
After a Git failure, the conductor can keep its lock.
A separate Git retry does not remove that lock or send the conductor announcement.

- If staging has changes, verify every file against the approved generation and signed manifest. Stop on unrelated files or newer remote history.
- If only staging has new commits, verify its contents and ancestry before a push.
- If a push timed out, compare the remote commit with staging before you push again. The remote may contain the commit.
- If staging matches the remote and only live trails, verify a clean live checkout and a direct ancestor relationship.
- If histories diverge, live has changes or the remote advanced unexpectedly, stop. Do not use `git reset` or `git push --force`.

After approval for a Git retry, use the existing conductor environment and the verified checkout paths.
If staging needs a commit or push, run this command from the application root.

```sh
node bin/commit-publish-repository.mjs
```

The script fetches before comparing history. It checks the remote after a push error and permits at most two push attempts.
It updates the clean live checkout with a fast-forward pull and checks the resulting commit.

If only live needs the approved commit, repeat the remote check immediately before the pull.
For the default branch and remote, run only this command.

```sh
git -C "${GLUSTER_LIVE_REPOSITORY_ROOT:?}" pull --ff-only origin main
```

## Restore the previous conductor

Keep the schedule suspended and forced builds paused during rollback.
Ask GitOps to verify suspension in the cluster before any pin changes.
A saved manifest cannot prove that the live schedule has stopped.

1. Confirm that all writers stopped. Preserve uncertain Leases, Jobs, checkpoints and retained volumes.
2. Reconcile incomplete publication against remote Git, the registry and signed repository metadata.
3. Verify the approved 27.0.15 digest against the release record.
4. Restore that digest for both `configure-workers` and `conductor` under suspension.
5. Compare both pins and the retained claims with [Kubernetes recovery](#kubernetes-recovery).

Version 27.0.15 lacks both Gluster source checks. Restoring the pins does not authorize builds.
Keep writers stopped until GitOps verifies both guards, all five paths and the admission policy on an approved replacement.
Preserve the suspension during that verification.

Keep the matching builder digests and admission rules together.
Keep other GitOps changes and published artifacts.
If a checkpoint conflicts with the initial request, stop that lane for inspection.

## Verify the result

1. Repeat the Git checks. Require clean status and the same approved commit in staging, remote and live.
2. Compare the public files with the signed generation, indexes, package signatures, provenance and image digests.
3. Confirm that no writer remains before GitOps resolves any retained lock.
4. Record the manual steps separately from the run result.

A manual retry does not prove an ordinary release.
For rollout verification, GitOps must check all six lanes in one ordinary run without manual intervention.
GitOps manages schedule changes separately.

## Recovery changes since 27.0.2

- Versions 27.0.3 and 27.0.4 corrected Node.js build inputs, package checks, worker selection and failure reports.
- Versions 27.0.5 and 27.0.6 corrected Debian patches, failed request handling and offline package tests.
- Version 27.0.7 verified signed BuildKit output and preserved the initial proof during recovery.
- Version 27.0.8 restored image builds, historical provenance checks, preview metadata and accurate lane summaries.
- Version 27.0.9 corrected log handling and unnamed OCI archive selection.
- Version 27.0.10 adds shutdown handling, shared log redaction and operator guidance. GitOps repaired Git ownership separately.

See the [release notes](../RELEASE_NOTES.md) for each patch.
