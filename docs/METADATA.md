# RPM file contract

Keep the existing YUM URLs. Start with an empty repository and a separate state directory.
Do not import previous catalog files or checkpoints.

- The default repository file is `/glusterfs-el10.repo`.
- The public key is `/keys/RPM-GPG-KEY-ELIWARE-GLUSTER`.
- The fingerprint is `82ECA351E170E8340B53B476EDCB5E0779687D60`.
- The stable alias is `/el10/x86_64/stable/`.
- Each release keeps its version path, such as `/el10/x86_64/11.2/`.
- Each preview uses `/el10/x86_64/previews/epel10-rolling-YYYY.MM.DD-<commit12>/`.

Relative aliases resolve inside `.generations/<id>/el10/x86_64/`. Stable and rolling may use different generations.
Each target contains RPMs, the public key, SHA256SUMS and repodata. Detached signatures cover SHA256SUMS and repodata/repomd.xml.
The publisher also writes signed provenance and the package validation record. Keep build logs and private state outside the tree.

## HTTP records

Use schema 1 and metadata_version 0.1.0. Keep generation IDs as decimal strings.

- `metadata/active-generation.json` names the most recent generation. Its ID must match `.generations/<id>/generation.json`.
- `metadata/catalog.json` contains active_generation, stable, preview and packages. Each record identifies the candidate, version, source ref and commit.
- The `distribution` is epel10. The package format is rpm. The rpm_repo field contains the public repository path.
- `metadata/repository-index.json` lists directories and file hashes. The signed release manifest covers the catalog and index.

Keep the conductor state in `rpm-conductor-state.json` under the private state root.
