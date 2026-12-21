# Troubleshooting

## Check the Debian shell patch

Debian and Ubuntu builds skip `08-bash-term-in-posix-shell.diff` when both scripts in `tools/gfind_missing_files` use Bash.
If both scripts use `/bin/sh`, the builder keeps the patch.
If only one script uses Bash, the builder switches the other script to Bash and skips the patch.

## Check a failed conductor run

Check the systemd unit status and recent log entries:

```sh
systemctl status gluster-packaging.service
journalctl -u gluster-packaging.service -b --no-pager
```

Read the conductor state at `metadata/conductor-state.json` under the
publication root. Find the failed lane and stage, then inspect that lane's
workspace logs. See the [logs guide](logs.md) for record locations.

## Check a failed package build

Read the lane build log under the configured workspace root. The conductor
checks the candidate and Smoke-1 result before it starts local Smoke-2 checks.

## Check a publication failure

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

Run a dry run to check current inputs and planned work:

```sh
node bin/conductor.mjs --dry-run
```

Start the systemd unit to run a release. The unit performs its own dry-run
preflight. Do not start a second release while the first run remains active.

Read the [pipeline guide](PIPELINE.md) for checkpoint and recovery behavior.
