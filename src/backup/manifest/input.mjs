import createBackupMetadata from "../metadata.mjs";

export default function createBackupManifestInput({ repositoryRoot, environment, now }) {
  return { repositoryRoot, ...createBackupMetadata({ environment, now }) };
}
