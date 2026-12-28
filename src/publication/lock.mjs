import os from "node:os";
import path from "node:path";
import { createSnowflakeGenerator } from "@eliware/common";
import { mkdir, open, readFile, rm } from "node:fs/promises";
import { default as env } from "../lib/env.mjs";
const staleAfterMs = Number(env("PUBLICATION_LOCK_STALE_MS", 6 * 60 * 60 * 1000));
const createLockId = createSnowflakeGenerator({
  workerId: Number(process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID || 0),
  processId: 5,
});
export default async function acquirePublicationLock(publishRoot) {
  const metadataDir = path.join(publishRoot, "metadata");
  const lockPath = path.join(metadataDir, "publication.lock");
  await mkdir(metadataDir, {
    recursive: true,
  });
  const record = {
    id: createLockId(),
    pid: process.pid,
    host: os.hostname(),
    started: new Date().toISOString(),
  };
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const handle = await open(lockPath, "wx");
      try {
        try {
          await handle.writeFile(`${JSON.stringify(record, null, 2)}\n`);
        } finally {
          await handle.close();
        }
      } catch (error) {
        await rm(lockPath, { force: true });
        throw error;
      }
      let released = false;
      return async () => {
        if (released) return;
        released = true;
        try {
          const current = JSON.parse(await readFile(lockPath, "utf8"));
          if (current.id === record.id)
            await rm(lockPath, {
              force: true,
            });
        } catch {
          /* This process no longer owns the lock. */
        }
      };
    } catch (error) {
      if (error.code !== "EEXIST" || attempt > 0) throw error;
      let existing;
      try {
        existing = JSON.parse(await readFile(lockPath, "utf8"));
      } catch {
        existing = null;
      }
      const startedAt = Date.parse(existing?.started || "");
      const localOwnerAlive =
        existing?.host === os.hostname() &&
        Number.isInteger(existing?.pid) &&
        (() => {
          try {
            process.kill(existing.pid, 0);
            return true;
          } catch {
            return false;
          }
        })();
      if (localOwnerAlive)
        throw new Error(`publication is locked by ${existing.host}:${existing.pid}`);
      if (!Number.isFinite(startedAt) || Date.now() - startedAt < staleAfterMs)
        throw new Error(
          `publication is locked${existing ? ` by ${existing.host}:${existing.pid}` : ""}`,
        );
      const guard = `${lockPath}.reclaim`;
      try {
        await mkdir(guard);
      } catch (guardError) {
        if (guardError.code === "EEXIST") throw new Error("publication is locked");
        throw guardError;
      }
      try {
        const current = JSON.parse(await readFile(lockPath, "utf8"));
        if (!existing.id || current.id !== existing.id || current.started !== existing.started)
          throw new Error("publication is locked");
        await rm(lockPath, { force: true });
      } finally {
        await rm(guard, { recursive: true, force: true });
      }
    }
  }
}
