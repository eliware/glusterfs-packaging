import {
  mkdir as createDirectory,
  readdir as readDirectory,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { default as readEnv } from "./lib/env.mjs";
import { default as runCommand } from "./lib/run.mjs";
import rotateBackupGenerations from "./backup/rotate-generations.mjs";
import retryBackupOperation from "./backup/retry.mjs";
import listNumberedBackupGenerations from "./backup/generations.mjs";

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
  const repositoryRoot = environment(
    "GLUSTER_REPOSITORY_ROOT",
    "/var/eliware/glusterfs-repository",
  );
  const backupRoot = environment("REPO_BACKUP_ROOT", "/repo-backups");
  const remote = environment("REPO_BACKUP_REMOTE");
  if (!remote) throw new Error("REPO_BACKUP_REMOTE must be configured outside the repository");
  const retention = Number(environment("REPO_BACKUP_RETENTION", "7"));
  const attempts = Number(environment("REPO_BACKUP_ATTEMPTS", "5"));
  if (!Number.isInteger(retention) || retention < 1)
    throw new Error("REPO_BACKUP_RETENTION must be a positive integer");
  const retry = (label, command, args) =>
    retryBackupOperation({ label, command, args, run, attempts, sleep, errorLog });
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
    await rotateBackupGenerations({ root: backupRoot, retention, mkdir, remove, move });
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
    const localGenerations = await listNumberedBackupGenerations({ root: backupRoot, readdir });
    log(`[repo-backup] completed generation 1; local generations ${localGenerations.join(", ")}`);
  } finally {
    await remove(staging, { recursive: true, force: true });
  }
}
