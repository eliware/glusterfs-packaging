import path from "node:path";
import reclaimLock from "./reclaim-lock.mjs";
import processIdentity from "./process-identity.mjs";
import isRunLockStale from "./lock/stale.mjs";

export default async function acquireRunLock({
  lockDir,
  mkdir,
  readFile,
  writeFile,
  rm,
  parseJson,
  stringifyJson,
  isoTimestamp,
  pid,
  kill,
  identify = processIdentity,
}) {
  const ownerFile = path.join(lockDir, "owner.json");
  const isStale = () => isRunLockStale({ ownerFile, readFile, parseJson, kill, identify });
  try {
    await mkdir(lockDir);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    if (!(await isStale()) || !(await reclaimLock({ lockDir, mkdir, rm, isStale })))
      throw new Error("another conductor run is already active");
    await mkdir(lockDir);
  }
  try {
    const identity = await identify(pid);
    await writeFile(ownerFile, stringifyJson({ pid, started: isoTimestamp(), identity }));
  } catch (error) {
    await rm(lockDir, { recursive: true, force: true });
    throw error;
  }
}
