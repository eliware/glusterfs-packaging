import { expect, test } from "@jest/globals";
import readBackupConfig from "../../src/backup/config.mjs";

test("requires a remote and positive retention", () => {
  expect(() => readBackupConfig(() => "")).toThrow("REPO_BACKUP_REMOTE");
  expect(() =>
    readBackupConfig((key, fallback) =>
      key === "REPO_BACKUP_REMOTE"
        ? "host:/backup"
        : key === "REPO_BACKUP_RETENTION"
          ? "0"
          : fallback,
    ),
  ).toThrow("REPO_BACKUP_RETENTION");
});

test("returns the configured backup settings", () => {
  const config = readBackupConfig((key, fallback) =>
    key === "REPO_BACKUP_REMOTE" ? "host:/backup" : fallback,
  );
  expect(config).toMatchObject({ remote: "host:/backup", retention: 7, attempts: 5 });
  expect(() =>
    readBackupConfig((key, fallback) =>
      key === "REPO_BACKUP_REMOTE"
        ? "host:/backup"
        : key === "REPO_BACKUP_RETENTION"
          ? "invalid"
          : fallback,
    ),
  ).toThrow("REPO_BACKUP_RETENTION");
});
