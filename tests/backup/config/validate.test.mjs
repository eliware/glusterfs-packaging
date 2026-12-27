import { expect, test } from "@jest/globals";
import validateBackupConfig from "../../../src/backup/config/validate.mjs";

test("accepts a remote and positive whole retention count", () => {
  expect(() => validateBackupConfig({ remote: "host:/backup", retention: 7 })).not.toThrow();
});

test("rejects a missing remote and invalid retention counts", () => {
  expect(() => validateBackupConfig({ remote: "", retention: 7 })).toThrow("REPO_BACKUP_REMOTE");
  expect(() => validateBackupConfig({ remote: "host:/backup", retention: 0 })).toThrow(
    "REPO_BACKUP_RETENTION",
  );
  expect(() => validateBackupConfig({ remote: "host:/backup", retention: 1.5 })).toThrow(
    "REPO_BACKUP_RETENTION",
  );
});
