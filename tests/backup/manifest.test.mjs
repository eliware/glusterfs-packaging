import { expect, test } from "@jest/globals";
import createBackupManifest from "../../src/backup/manifest.mjs";

test("formats the backup manifest", () => {
  expect(
    createBackupManifest({ repositoryRoot: "/repo", hostname: "host", createdAt: "now" }),
  ).toBe("GlusterFS published repository backup\ncreated_at=now\nsource=/repo\nhostname=host\n");
});
