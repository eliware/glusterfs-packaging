# Requirements

Use Node.js 26 or later with npm. Local container checks require Docker Engine.
Use the single CentOS Stream 10 x86_64 conductor image. Pin its digest in CONDUCTOR_IMAGE.

The conductor requires Git, SSH, curl, GnuPG, rpm, rpmsign and createrepo_c.
Attach signing material only where the conductor needs it. Supply credentials through protected configuration.
Allow read access to upstream Git and release metadata.

Check [the Kubernetes configuration](CLUSTER-BOUNDARIES.md) and [the environment example](../.env.example) before scheduling a run.
