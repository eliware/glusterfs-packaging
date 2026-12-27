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
  for (const retention of ["0", "1.5", "invalid"])
    expect(() =>
      readBackupConfig((key, fallback) =>
        key === "REPO_BACKUP_REMOTE"
          ? "host:/backup"
          : key === "REPO_BACKUP_RETENTION"
            ? retention
            : fallback,
      ),
    ).toThrow("REPO_BACKUP_RETENTION");
});

test("returns the configured backup settings", () => {
  const config = readBackupConfig((key, fallback) =>
    key === "REPO_BACKUP_REMOTE" ? "host:/backup" : fallback,
  );
  expect(config).toMatchObject({ remote: "host:/backup", retention: 7, attempts: 5 });
});

test("requires a positive integer attempt count", () => {
  for (const attempts of ["0", "1.5", "invalid"]) {
    expect(() =>
      readBackupConfig((key, fallback) =>
        key === "REPO_BACKUP_REMOTE"
          ? "host:/backup"
          : key === "REPO_BACKUP_ATTEMPTS"
            ? attempts
            : fallback,
      ),
    ).toThrow("REPO_BACKUP_ATTEMPTS");
  }
});
