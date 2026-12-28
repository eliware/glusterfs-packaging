import { expect, test } from "@jest/globals";
import createBackupManifestInput from "../../../src/backup/manifest/input.mjs";

test("combines the repository root with backup metadata", () => {
  expect(
    createBackupManifestInput({
      repositoryRoot: "/repository",
      environment: (_name, fallback) => fallback,
      now: () => new Date("2026-12-27T00:00:00.000Z"),
    }),
  ).toEqual({
    repositoryRoot: "/repository",
    hostname: "unknown",
    createdAt: "2026-12-27T00:00:00.000Z",
  });
});
