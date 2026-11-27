import path from "node:path";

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
  try {
    await mkdir(lockDir);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    try {
      const owner = parseJson(
        await readFile(path.join(lockDir, "owner.json"), "utf8"),
        "conductor lock owner",
      );
      kill(owner.pid, 0);
      throw new Error("another conductor run is already active");
    } catch (ownerError) {
      if (ownerError.message === "another conductor run is already active") throw ownerError;
      if (ownerError.code !== "ESRCH" && ownerError.code !== "ENOENT") throw ownerError;
      await rm(lockDir, { recursive: true, force: true });
      await mkdir(lockDir);
    }
  }
  await writeFile(
    path.join(lockDir, "owner.json"),
    stringifyJson({ pid, started: isoTimestamp() }),
  );
}
