# Scope

`@eliware/glusterfs-packaging` builds, validates and signs CentOS Stream 10 x86_64 RPMs.
It maintains stable releases and rolling previews. One conductor container compiles and verifies both lanes sequentially before the final Git synchronization.
GitOps owns deployment, storage, the data repository and rollback.
The HTTP server serves the [signed repository tree](METADATA.md).
