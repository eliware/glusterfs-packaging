import path from "node:path";
import createBackupManifest from "../manifest.mjs";
import createBackupManifestInput from "./input.mjs";

export default async function writeBackupManifest({
  staging,
  repositoryRoot,
  environment,
  now,
  write,
}) {
  const input = createBackupManifestInput({ repositoryRoot, environment, now });
  await write(path.join(staging, "BACKUP-MANIFEST.txt"), createBackupManifest(input));
}
