# RPM pipeline

## Select the source

One conductor container runs both lanes in order. It resolves the latest stable upstream tag and the current devel commit.
Stable accepts release tags that match `vMAJOR.MINOR` or `vMAJOR.MINOR.PATCH`. It skips drafts and prereleases. Rolling includes the date and the first 12 commit characters.

The conductor checks the source, image digest, smoke-test proof and published provenance.
It skips unchanged packages. An unchanged run can retry an incomplete Git push.

## Build and verify

1. Check the Lease, the candidate volume, both lane volumes and the RAM disk.
2. Process stable first. Start rolling after stable finishes or fails if the shared checks pass.
3. Restore the lane checkout and compatible compiler cache into the 2 GiB RAM disk.
4. Fetch the exact upstream commit if needed. Compile and package the RPMs in RAM.
5. Verify file hashes before and after export. Save the checkout and cache in a new generation.
6. Verify the saved files before switching the lane's current link. Keep the previous generation.
7. Verify RPM versions and architecture. Sign the build record.
8. Run one local `smoke-test` to check bundle identity, hashes, required packages and RPM headers.
9. Sign and verify the RPMs. Create YUM metadata and sign the checksums and metadata.

The root Dockerfile builds the only image. Both lanes run without BuildKit or a separate Kubernetes Job.
The conductor runs the compiler with restricted filesystem access and a separate environment.
It does not install the candidate packages or run a second test after signing.

## Publish

The conductor serializes changes under the repository lock. It verifies the signed proof again before it copies files.
Each lane has separate aliases. See [the file contract](METADATA.md).

The configured publisher commits staging and verifies the remote commit before it updates the live checkout.
A failed lane keeps the previous verified packages available. Follow [the recovery procedure](recovery.md) before publication resumes.

GitOps owns cutover, schedule changes and live verification. Keep deployment separate from the conductor release.
