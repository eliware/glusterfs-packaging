export default async function isRunLockStale({ ownerFile, readFile, parseJson, kill, identify }) {
  try {
    const owner = parseJson(await readFile(ownerFile, "utf8"), "conductor lock owner");
    kill(owner.pid, 0);
    const identity = owner.identity && (await identify(owner.pid));
    return Boolean(identity && identity !== owner.identity);
  } catch (error) {
    if (error.code === "ESRCH") return true;
    if (error.code === "ENOENT") throw new Error("conductor lock is being initialized");
    throw error;
  }
}
