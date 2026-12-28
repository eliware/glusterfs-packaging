import { expect, jest, test } from "@jest/globals";
import writeBackupManifest from "../../../src/backup/manifest/writer.mjs";

test("writes the formatted backup manifest into staging", async () => {
  const write = jest.fn(async () => {});
  await writeBackupManifest({
    staging: "/backup/.staging",
    repositoryRoot: "/repository",
    environment: (name, fallback) => (name === "HOSTNAME" ? "host-1" : fallback),
    now: () => new Date("2026-12-27T00:00:00.000Z"),
    write,
  });
  expect(write).toHaveBeenCalledWith(
    "/backup/.staging/BACKUP-MANIFEST.txt",
    expect.stringContaining("source=/repository"),
  );
});
