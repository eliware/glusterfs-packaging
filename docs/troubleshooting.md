# Troubleshooting

## Check the Debian shell patch

Debian and Ubuntu builds skip `08-bash-term-in-posix-shell.diff` when both scripts in `tools/gfind_missing_files` use Bash.
If both scripts use `/bin/sh`, the builder keeps the patch.
If only one script uses Bash, the builder switches the other script to Bash and skips the patch.

## Check a failed conductor run

Read the Kubernetes Job status and conductor logs when the Kubernetes runner is available.
Read the conductor state at `conductor-state.json` under `CONDUCTOR_STATE_ROOT`.
Find the failed lane and stage, then inspect that lane's workspace logs.

Check the conductor Lease when a run stops before it finishes.
Check that the Lease holder and renewal times match the active pod.
The repository has no Kubernetes development environment for API integration tests.

## Check a shared BuildKit worker Lease

Confirm that the configured worker Lease exists in its namespace.
Check its holder, renewal time, resource version, and exclusion marker.
The conductor uses GET and conditional PUT for shared worker Leases.
It does not create, patch, or delete them.
If a Lease is missing, ask the cluster owner to restore the precreated object before retrying.

After a resourceVersion conflict, let the conductor reread the Lease and check ownership again.
Keep the current owner and exclusion while the prior BuildKit process may run.
After an operator confirms termination, preserve the Lease UID and unrelated metadata.
Remove only the exclusion marker and replace the full object with its current resourceVersion.
Use `kubectl replace -f` for the conditional update.
Do not use `kubectl annotate` because it sends PATCH.

## Check a failed package build

Read the lane build log under the configured workspace root.
Check the Job and Pod identifiers against the `complete` file.
The conductor verifies the exported files and their hashes before it accepts the candidate.
If the writer might remain active, follow the [recovery steps](PIPELINE.md#verification-and-rollback).

Smoke Jobs require a configured FUSE device resource and a selected disposable node.
They run without privileged mode or privilege escalation. They use the `RuntimeDefault` seccomp profile.
They drop all capabilities before adding `SYS_ADMIN` and `DAC_OVERRIDE`.

If a Job cannot request the configured device, report the admission or device allocation failure and stop that stage.
Smoke-2 runs in a Kubernetes Job for each RPM and DEB package target.

## Check a publication failure

If publication started, follow the [publication recovery guide](recovery.md) before any retry.

Check the repository metadata, package signatures, and image catalog before you
retry a failed run. A lane can publish artifacts before a later report or
metadata step fails.

Read `logs/publication.log` inside the failed candidate workspace. This log
contains signing output and the publisher's detailed error. The conductor log
also names the failed lane and command.

## Check a publication lock

The publisher stores its lock at `metadata/publication.lock` under the
publication root. The record lists the host, process ID, and start time. The
publisher removes the lock when its process exits.

If a run stops during publication, the lock file can prevent a later publisher
from starting. Check the recorded process on the recorded host before you
remove the lock:

```sh
cat /path/to/publication-root/metadata/publication.lock
ps -p PID -o pid,ppid,lstart,cmd
```

Replace `PID` with the process ID from the lock record. Keep the lock while the
recorded publisher runs. Remove it after that process stops and you confirm
that no publisher can write to the publication root.

The default stale lock timeout is six hours. An unrelated process with a reused
ID can keep an expired record active.

The publisher uses `metadata/publication.lock.reclaim` to guard stale lock recovery.
If recovery stops, check that no publisher is active before removing the guard directory.
Keep the guard while a publisher recovers the lock.

The conductor and publisher remove newly created locks if they cannot write the owner record.
If lock initialization fails, check available disk capacity and permissions before retrying.

## Retry safely

Run a local dry run to check current inputs and planned work:

```sh
node bin/conductor.mjs --dry-run
```

For rollout checks, follow the [Kubernetes recovery guide](recovery.md#kubernetes-recovery).
Do not start a second conductor while the first run remains active.

Read the [pipeline guide](PIPELINE.md) for checkpoint and recovery behavior.
