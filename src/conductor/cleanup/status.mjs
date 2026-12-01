export default async function cleanupConductorStatus({ conductorStatus, statusDirectory, rm }) {
  if (conductorStatus) conductorStatus.stop();
  if (statusDirectory) await rm(statusDirectory, { recursive: true, force: true });
}
