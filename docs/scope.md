# Project scope

## In scope

This repository builds GlusterFS RPM and DEB packages, signs package
repositories, builds runtime images, and records validation and provenance.
The release conductor coordinates those steps and publishes release records.

## Outside scope

This repository does not manage GlusterFS clusters, shared storage, or host
deployment. Operators manage infrastructure, credentials, systemd settings,
and backup destinations outside Git.

The project does not publish application data or manage application storage.
See the [storage boundaries](CLUSTER-BOUNDARIES.md) for details.
