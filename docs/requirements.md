# Requirements

Use Node.js 26 or later with npm. Local container checks require Docker Engine.
Use CentOS Stream 10 x86_64 with the RPM builder that GitOps approves.
Pin the full builder digest in RPM_BUILDER_IMAGE. Use that digest for both package and smoke Jobs.

The conductor requires Git, SSH, curl, GnuPG, rpm, rpmsign and createrepo_c.
Attach signing material only where the conductor needs it. Supply credentials through protected configuration.
Allow read access to upstream Git and release metadata. Allow DNF access to the dependency repositories listed in [the pipeline](PIPELINE.md).

Check [the Kubernetes configuration](CLUSTER-BOUNDARIES.md) and [the environment example](../.env.example) before scheduling a run.
