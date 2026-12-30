# Storage ownership

GitOps provides storage and controls access. The packaging application manages the files in each assigned path.

## Package builds

Each stable and rolling lane for EPEL 10, Debian and Ubuntu has its own directory on Gluster.
The builder mounts only its lane at `/lane`. Keep that volume outside the conductor and smoke Jobs.
Each generation pairs one clean checkout with one compiler cache.
The builder restores the cache only when the builder image matches.

The builder uses RAM for compilation, temporary files and repository indexes.
The shared directory `exchange/` carries the request, packaging tools, candidates and verification data between the conductor and the builder.
The Job reads `/input/context.tar` and `/input/writer`.
It checks `/exchange/request` and writes results under `/exchange`.
Keep saved checkouts and published repositories outside `exchange/`.

Follow the [package Job guide](PIPELINE.md#package-jobs) for volume mappings, permissions and recovery.
If Gluster verification fails, stop the build. A local directory cannot prove shared access.

## Conductor and publication

Keep checkpoints, logs and recovery records outside the disposable workspace.
Keep signing keys and publication credentials outside builders.
Preserve the staging and live checkouts separately from the build directories.

The conductor verifies candidates before publication. It pushes staging and verifies the remote commit before updating the live checkout.
If a publication step fails, follow the [publication recovery guide](recovery.md).

Keep storage endpoints and credentials in private deployment settings.
Keep packaging storage separate from application storage.
