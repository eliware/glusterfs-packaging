# Storage ownership

The packaging conductor uses two storage locations that operators provide:

- A build workspace stores source state, logs, and lane caches.
- A publication location stores repositories, metadata, release records, and web content.

Keep storage paths, server names, volume identifiers, and credentials in private deployment settings. Do not commit these values.

The packaging project reads and writes these locations. It does not create or manage the storage system. Other applications can use a separate storage cluster.

Keep build workspaces separate from published output. Keep the packaging storage system separate from application storage. Store backup endpoints in private deployment settings.
