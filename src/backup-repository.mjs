import {
  mkdir as createDirectory,
  readdir as readDirectory,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { env as readEnv, run as runCommand } from "./lib.mjs";

export default async function backupRepository(dependencies = {}) {
  const {
    mkdir = createDirectory,
    readdir = readDirectory,
    move = rename,
    remove = rm,
    write = writeFile,
    environment = readEnv,
    run = runCommand,
    uuid = randomUUID,
    processId = process.pid,
    sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
    log = console.log,
    errorLog = console.error,
  } = dependencies;
  const repositoryRoot = environment("GLUSTER_REPOSITORY_ROOT", "/mnt/pvc/gluster-repository-http");
  const backupRoot = environment("REPO_BACKUP_ROOT", "/repo-backups");
  const remote = environment("REPO_BACKUP_REMOTE");
  if (!remote) throw new Error("REPO_BACKUP_REMOTE must be configured outside the repository");
  const retention = Number(environment("REPO_BACKUP_RETENTION", "7"));
  const attempts = Number(environment("REPO_BACKUP_ATTEMPTS", "5"));
  if (!Number.isInteger(retention) || retention < 1)
    throw new Error("REPO_BACKUP_RETENTION must be a positive integer");
  const retry = async (label, command, args) => {
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        return await run(command, args);
      } catch (error) {
        lastError = error;
        if (attempt === attempts) break;
        const delay = Math.min(30000, attempt * 5000);
        errorLog(
          `[repo-backup] retry ${label} attempt=${attempt}/${attempts} wait=${Math.ceil(delay / 1000)}s`,
        );
        await sleep(delay);
      }
    }
    throw lastError;
  };
  const numberedDirectories = async (root) =>
    (await readdir(root, { withFileTypes: true }).catch(() => []))
      .filter((entry) => entry.isDirectory() && /^\d+$/.test(entry.name))
      .map((entry) => Number(entry.name))
      .sort((left, right) => left - right);
  const rotate = async (root) => {
    await mkdir(root, { recursive: true });
    await remove(path.join(root, String(retention)), { recursive: true, force: true });
    for (let generation = retention - 1; generation >= 1; generation -= 1) {
      const source = path.join(root, String(generation));
      const destination = path.join(root, String(generation + 1));
      try {
        await move(source, destination);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
  };
  const staging = path.join(backupRoot, `.staging-${processId}-${uuid()}`);
  await mkdir(staging, { recursive: true });
  try {
    await remove(path.join(repositoryRoot, "BACKUP-MANIFEST.txt"), { force: true });
    await retry("local rsync", "rsync", [
      "--archive",
      "--hard-links",
      "--delete",
      "--numeric-ids",
      "--exclude",
      "BACKUP-MANIFEST.txt",
      `${repositoryRoot}/`,
      `${staging}/`,
    ]);
    await write(
      path.join(staging, "BACKUP-MANIFEST.txt"),
      [
        "GlusterFS published repository backup",
        `created_at=${new Date().toISOString()}`,
        `source=${repositoryRoot}`,
        `hostname=${environment("HOSTNAME", "unknown")}`,
        "",
      ].join("\n"),
    );
    await rotate(backupRoot);
    await move(staging, path.join(backupRoot, "1"));
    await retry("remote rotation", "ssh", [
      "-o",
      "BatchMode=yes",
      "-o",
      "ConnectTimeout=10",
      remote.split(":")[0],
      "node /usr/local/sbin/repo-backups-rotate.mjs",
    ]);
    await retry("remote rsync", "rsync", [
      "--archive",
      "--hard-links",
      "--delete",
      "--numeric-ids",
      `${backupRoot}/1/`,
      `${remote}/1/`,
    ]);
    const localGenerations = await numberedDirectories(backupRoot);
    log(`[repo-backup] completed generation 1; local generations ${localGenerations.join(", ")}`);
  } finally {
    await remove(staging, { recursive: true, force: true });
  }
}
