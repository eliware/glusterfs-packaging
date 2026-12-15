// Only one process may inspect and remove a stale lock at a time.
export default async function reclaimLock({ lockDir, mkdir, rm, isStale }) {
  const guard = `${lockDir}.reclaim`;
  try {
    await mkdir(guard);
  } catch (error) {
    if (error.code === "EEXIST") return false;
    throw error;
  }
  try {
    if (!(await isStale())) return false;
    await rm(lockDir, { recursive: true, force: true });
    return true;
  } finally {
    await rm(guard, { recursive: true, force: true });
  }
}
