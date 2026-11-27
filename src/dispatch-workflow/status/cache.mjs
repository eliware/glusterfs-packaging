import path from "node:path";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";

export default function createWorkflowStatusCache({
  env,
  runGh,
  sleep,
  statusCacheLock,
  statusCachePath,
  statusCacheTtlMs,
}) {
  const readStatusCache = async () => {
    try {
      const [metadata, contents] = await Promise.all([
        stat(statusCachePath),
        readFile(statusCachePath, "utf8"),
      ]);
      const cache = JSON.parse(contents);
      if (metadata.mtimeMs + statusCacheTtlMs > Date.now()) return cache;
    } catch {}
    return null;
  };
  const refreshStatusCache = async (forceRefresh = false) => {
    await mkdir(path.dirname(statusCachePath), { recursive: true });
    let ownsLock = false;
    const attempts = Number(env("CONDUCTOR_GH_STATUS_LOCK_ATTEMPTS", "600"));
    for (let attempt = 0; attempt < attempts && !ownsLock; attempt += 1) {
      try {
        await mkdir(statusCacheLock);
        ownsLock = true;
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        try {
          const age = Date.now() - (await stat(statusCacheLock)).mtimeMs;
          if (age > Number(env("CONDUCTOR_GH_STATUS_LOCK_STALE_MS", "120000"))) {
            await rm(statusCacheLock, { recursive: true, force: true });
            continue;
          }
        } catch {}
        const cached = await readStatusCache();
        if (cached && !forceRefresh) return cached;
        await sleep(100);
      }
    }
    if (!ownsLock)
      throw new Error(`timed out waiting for GitHub status cache after ${attempts / 10}s`);
    try {
      const cached = await readStatusCache();
      if (cached && !forceRefresh) return cached;
      const runs = JSON.parse(
        (
          await runGh(
            ["run", "list", "--limit", "100", "--json", "databaseId,status,conclusion"],
            "repository workflow status list",
          )
        ).stdout,
      );
      const cache = { runs, generated: new Date().toISOString() };
      await writeFile(statusCachePath, `${JSON.stringify(cache)}\n`);
      return cache;
    } finally {
      await rm(statusCacheLock, { recursive: true, force: true });
    }
  };
  const getRunStatus = async (runId) => {
    const cache = (await readStatusCache()) || (await refreshStatusCache());
    const record = cache.runs.find((item) => String(item.databaseId) === String(runId));
    if (record) return record;
    const refreshed = await refreshStatusCache(true);
    return refreshed.runs.find((item) => String(item.databaseId) === String(runId));
  };
  return { getRunStatus, readStatusCache, refreshStatusCache };
}
