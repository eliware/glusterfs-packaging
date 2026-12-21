export default function createBackupManifest({ repositoryRoot, hostname, createdAt }) {
  return [
    "GlusterFS published repository backup",
    `created_at=${createdAt}`,
    `source=${repositoryRoot}`,
    `hostname=${hostname}`,
    "",
  ].join("\n");
}
