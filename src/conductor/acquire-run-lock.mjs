import path from "node:path";
import reclaimLock from "./reclaim-lock.mjs";
import processIdentity from "./process-identity.mjs";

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
  const isStale = async () => {
    try {
      const owner = parseJson(await readFile(ownerFile, "utf8"), "conductor lock owner");
      kill(owner.pid, 0);
      const identity = owner.identity && (await identify(owner.pid));
      if (identity && identity !== owner.identity) return true;
      return false;
    } catch (error) {
      if (error.code === "ESRCH") return true;
      if (error.code === "ENOENT") throw new Error("conductor lock is being initialized");
      throw error;
    }
  };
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
