import { expect, jest, test } from "@jest/globals";
import listNumberedBackupGenerations from "../../src/backup/generations.mjs";

test("returns sorted numeric generation directories only", async () => {
  await expect(
    listNumberedBackupGenerations({
      root: "/backups",
      readdir: jest.fn(async () => [
        { name: "10", isDirectory: () => true },
        { name: "notes", isDirectory: () => true },
        { name: "2", isDirectory: () => true },
        { name: "3", isDirectory: () => false },
      ]),
    }),
  ).resolves.toEqual([2, 10]);
});

test("returns an empty list when the backup root cannot be read", async () => {
  await expect(
    listNumberedBackupGenerations({
      root: "/backups",
      readdir: jest.fn(async () => {
        throw new Error("missing");
      }),
    }),
  ).resolves.toEqual([]);
});
