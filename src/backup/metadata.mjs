export default function createBackupMetadata({ environment, now = () => new Date() }) {
  return {
    hostname: environment("HOSTNAME", "unknown"),
    createdAt: now().toISOString(),
  };
}
