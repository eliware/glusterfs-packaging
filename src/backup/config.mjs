export default function readBackupConfig(environment) {
  const repositoryRoot = environment(
    "GLUSTER_REPOSITORY_ROOT",
    "/var/eliware/glusterfs-repository",
  );
  const backupRoot = environment("REPO_BACKUP_ROOT", "/repo-backups");
  const remote = environment("REPO_BACKUP_REMOTE");
  const retention = Number(environment("REPO_BACKUP_RETENTION", "7"));
  const attempts = Number(environment("REPO_BACKUP_ATTEMPTS", "5"));
  if (!remote) throw new Error("REPO_BACKUP_REMOTE must be configured outside the repository");
  if (!Number.isInteger(retention) || retention < 1)
    throw new Error("REPO_BACKUP_RETENTION must be a positive integer");
  if (!Number.isInteger(attempts) || attempts < 1)
    throw new Error("REPO_BACKUP_ATTEMPTS must be a positive integer");
  return { repositoryRoot, backupRoot, remote, retention, attempts };
}
