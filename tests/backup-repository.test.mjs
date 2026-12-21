import { expect, jest, test } from "@jest/globals";
import backupRepository from "../src/backup-repository.mjs";
import path from "node:path";

const settings = new Map([
  ["GLUSTER_REPOSITORY_ROOT", "repository"],
  ["REPO_BACKUP_ROOT", "backups"],
  ["REPO_BACKUP_REMOTE", "backup@example.test:remote-backups"],
]);
const makeDependencies = (overrides = {}) => ({
  environment: (name, fallback) => settings.get(name) ?? fallback,
  mkdir: jest.fn(async () => {}),
  remove: jest.fn(async () => {}),
  readdir: jest.fn(async () => []),
  move: jest.fn(async () => {}),
  write: jest.fn(async () => {}),
  run: jest.fn(async () => ({ stdout: "" })),
  sleep: jest.fn(async () => {}),
  log: jest.fn(),
  errorLog: jest.fn(),
  uuid: () => "test-id",
  processId: 42,
  ...overrides,
});

test("requires a remote and a positive integer retention count", async () => {
  const currentRemote = process.env.REPO_BACKUP_REMOTE;
  process.env.REPO_BACKUP_REMOTE = "";
  await expect(backupRepository()).rejects.toThrow(
    "REPO_BACKUP_REMOTE must be configured outside the repository",
  );
  if (currentRemote === undefined) delete process.env.REPO_BACKUP_REMOTE;
  else process.env.REPO_BACKUP_REMOTE = currentRemote;
  await expect(backupRepository(makeDependencies({ environment: () => "" }))).rejects.toThrow(
    "REPO_BACKUP_REMOTE must be configured outside the repository",
  );
  await expect(
    backupRepository(
      makeDependencies({
        environment: (name, fallback) =>
          name === "REPO_BACKUP_RETENTION" ? "0" : (settings.get(name) ?? fallback),
      }),
    ),
  ).rejects.toThrow("REPO_BACKUP_RETENTION must be a positive integer");
});

test("retries sync, rotates generations, writes a manifest, and cleans staging", async () => {
  let localAttempts = 0;
  const dependencies = makeDependencies({
    environment: (name, fallback) =>
      name === "REPO_BACKUP_RETENTION" ? "3" : (settings.get(name) ?? fallback),
    readdir: async () => [
      { name: "3", isDirectory: () => true },
      { name: "2", isDirectory: () => true },
      { name: "notes", isDirectory: () => true },
      { name: "4", isDirectory: () => false },
    ],
    move: async (source, destination) => {
      if (source.endsWith(`${path.sep}2`) && destination.endsWith(`${path.sep}3`))
        throw Object.assign(new Error("missing generation"), { code: "ENOENT" });
    },
    run: async (command, args) => {
      if (command === "rsync" && args.at(-2) === "repository/") {
        localAttempts += 1;
        if (localAttempts === 1) throw new Error("temporary sync failure");
      }
      return { stdout: "" };
    },
  });
  await backupRepository(dependencies);
  expect(dependencies.remove).not.toHaveBeenCalledWith(
    path.join("repository", "BACKUP-MANIFEST.txt"),
    expect.anything(),
  );
  expect(localAttempts).toBe(2);
  expect(dependencies.sleep).toHaveBeenCalledWith(5000);
  expect(dependencies.write).toHaveBeenCalledWith(
    path.join("backups", ".staging-42-test-id", "BACKUP-MANIFEST.txt"),
    expect.stringContaining("source=repository"),
  );
  expect(dependencies.log).toHaveBeenCalledWith(
    "[repo-backup] completed generation 1; local generations 2, 3",
  );
  expect(dependencies.remove).toHaveBeenLastCalledWith(
    path.join("backups", ".staging-42-test-id"),
    { recursive: true, force: true },
  );
});

test("cleans staging when synchronization exhausts its attempts", async () => {
  const failure = new Error("sync failed");
  const dependencies = makeDependencies({
    environment: (name, fallback) =>
      name === "REPO_BACKUP_ATTEMPTS" ? "1" : (settings.get(name) ?? fallback),
    run: async () => {
      throw failure;
    },
  });
  await expect(backupRepository(dependencies)).rejects.toBe(failure);
  expect(dependencies.remove).toHaveBeenLastCalledWith(
    path.join("backups", ".staging-42-test-id"),
    { recursive: true, force: true },
  );
});

test("rejects rotation errors other than a missing generation", async () => {
  const failure = new Error("permission denied");
  const dependencies = makeDependencies({
    move: async (source) => {
      if (source.endsWith(`${path.sep}1`)) throw failure;
    },
  });
  await expect(backupRepository(dependencies)).rejects.toBe(failure);
  expect(dependencies.remove).toHaveBeenLastCalledWith(
    path.join("backups", ".staging-42-test-id"),
    { recursive: true, force: true },
  );
});

test("uses the default backoff delay after a temporary sync failure", async () => {
  jest.useFakeTimers();
  let localAttempts = 0;
  const dependencies = makeDependencies({
    environment: (name, fallback) =>
      name === "REPO_BACKUP_ATTEMPTS" ? "2" : (settings.get(name) ?? fallback),
    sleep: undefined,
    run: async (command, args) => {
      if (command === "rsync" && args.at(-2) === "repository/") {
        localAttempts += 1;
        if (localAttempts === 1) throw new Error("temporary sync failure");
      }
      return { stdout: "" };
    },
  });
  try {
    const operation = backupRepository(dependencies);
    await jest.advanceTimersByTimeAsync(5000);
    await expect(operation).resolves.toBeUndefined();
  } finally {
    jest.useRealTimers();
  }
  expect(localAttempts).toBe(2);
});

test("continues when the backup generation directory cannot be listed", async () => {
  const dependencies = makeDependencies({
    readdir: async () => {
      throw new Error("listing unavailable");
    },
  });
  await expect(backupRepository(dependencies)).resolves.toBeUndefined();
  expect(dependencies.log).toHaveBeenCalledWith(
    "[repo-backup] completed generation 1; local generations ",
  );
});
