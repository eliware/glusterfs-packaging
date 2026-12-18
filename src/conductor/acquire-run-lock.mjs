import path from "node:path";
import reclaimLock from "./reclaim-lock.mjs";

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
}) {
  const ownerFile = path.join(lockDir, "owner.json");
  const isStale = async () => {
    try {
      const owner = parseJson(await readFile(ownerFile, "utf8"), "conductor lock owner");
      kill(owner.pid, 0);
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
    await writeFile(ownerFile, stringifyJson({ pid, started: isoTimestamp() }));
  } catch (error) {
    await rm(lockDir, { recursive: true, force: true });
    throw error;
  }
}
