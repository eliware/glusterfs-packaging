export default function validateBackupConfig({ remote, retention }) {
  if (!remote) throw new Error("REPO_BACKUP_REMOTE must be configured outside the repository");
  if (!Number.isInteger(retention) || retention < 1)
    throw new Error("REPO_BACKUP_RETENTION must be a positive integer");
}
