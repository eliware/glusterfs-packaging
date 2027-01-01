# Publication recovery

Stop scheduling before recovery. Preserve the previous signed tree, state, candidate, logs and both Git checkouts.
Verify the Lease and storage source before accepting any output.
If the build status remains uncertain, confirm termination and that publication did not occur before a retry.

## Identify the last completed step

Compare the checkpoint with the run, request, `attempt`, source revision, conductor revision and image digest.
A `smoke-test-passed` checkpoint permits signing only after proof verification. A `publication-ready` checkpoint requires a verified signed snapshot.

Keep pending records from the earlier multi-stage pipeline separate. Do not relabel earlier results.
If any identity conflicts, preserve the records and reject the candidate.
If a lane fails, keep the last verified aliases for both lanes.

Compare staging `HEAD`, the remote branch and the live checkout.
If the push succeeded, retry only the live update from the verified remote commit.
If the push failed, inspect the remote before you retry. Do not use a force push.
Verify the signed manifest, active generation, aliases and package checksums before resuming the schedule.

For rollback, GitOps restores the prior verified tree and matching conductor configuration under suspension.
Keep previous checkouts separate. Do not point the RPM publisher at a mixed repository.

## Check a pending build

If the lane failed without build proof, check `<CONDUCTOR_STATE_ROOT>/recovery/<request_id>-<attempt>.json`.
The record must match the pending `lane_id`, `request_id`, `attempt`, `candidate_run_id`, `source_commit`, `conductor_revision` and `job`.
It must report `status: "failed"`, `worker_terminated: true` and `publication_started: false`.

If the candidate directory, validation, package checkpoint or pending publication exists, stop.
Do not delete files or create a record to force a retry.
If proof is missing or conflicts, ask GitOps to check the run before you continue.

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
If access fails, ask GitOps to correct the affected paths before you retry.
For a fetch test, use disposable copies of both Git directories with the same permissions.
Run `git fetch origin main` two times in each copy as UID 10001.
After each fetch, verify the commit in `FETCH_HEAD` and check write access.
