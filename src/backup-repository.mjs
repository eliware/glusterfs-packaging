import readBackupConfig from "./backup/config.mjs";
import createBackupManifest from "./backup/manifest.mjs";
import createBackupMetadata from "./backup/metadata.mjs";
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
    now = () => new Date(),
  } = dependencies;
  const { repositoryRoot, backupRoot, remote, retention, attempts } = readBackupConfig(environment);
  const retry = (label, command, args) =>
    retryBackupOperation({ label, command, args, run, attempts, sleep, errorLog });
  const staging = path.join(backupRoot, `.staging-${processId}-${uuid()}`);
  await mkdir(staging, { recursive: true });
  try {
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
      createBackupManifest({
        repositoryRoot,
        ...createBackupMetadata({ environment, now }),
      }),
    );
    const rollbackRotation = await rotateBackupGenerations({
      root: backupRoot,
      retention,
      mkdir,
      remove,
      move,
    });
    try {
      await move(staging, path.join(backupRoot, "1"));
    } catch (error) {
      try {
        await rollbackRotation();
      } catch (rollbackError) {
        throw new AggregateError([error, rollbackError], "backup generation rollback failed");
      }
      throw error;
    }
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
