# RPM pipeline

## Select the source

The conductor resolves the latest stable upstream release tag and the current devel commit.
Both lanes use the same CentOS Stream 10 x86_64 builder digest.
The stable lane uses the upstream version. The rolling version includes the date and the first 12 commit characters.

A verified checkpoint matches the source, builder and signed installation results.
The conductor skips unchanged packages. An unchanged run can retry an incomplete Git push.

## Build and verify

1. The conductor checks its Lease and verifies the Gluster volumes.
2. It creates a separate Kubernetes Job for each changed lane.
3. The Job verifies its lane, request, `attempt`, Job and Pod identities before it accepts the context.
4. It copies the checkout and compiler cache into a 2 GiB memory volume.
5. It fetches the exact source commit and builds RPMs with the pinned SELinux inputs.
6. It verifies storage again before saving the cache and exporting the candidate.
7. The conductor verifies file hashes and RPM headers. It signs the build record.
8. The first smoke Job checks the bundle identity, hashes and required package headers.
9. The conductor signs the RPMs, creates YUM metadata and signs the checksums and repository index.
10. The second smoke Job verifies the public key, signatures and checksums in the same builder.
11. DNF installs into a clean root under `/scratch`. The Job checks installed versions and runs both Gluster commands.

DNF needs BaseOS, AppStream, CRB and EPEL for dependencies. It uses the staged RPM directory for GlusterFS.
The tests run without a FUSE device or a registry push.

## Publish

The conductor serializes changes under the repository lock. It verifies the signed proof again before it copies files.
Each lane has separate aliases. See [the file contract](METADATA.md).

The configured publisher commits staging and verifies the remote commit before it updates the live checkout.
A failed lane must keep the previous verified packages available. Follow [the recovery procedure](recovery.md) before publication resumes.

GitOps owns cutover, schedule changes and live verification. Keep deployment separate from the conductor release.
