import { expect, jest, test } from "@jest/globals";
import readPublicationRecords from "../../../../src/write/catalog/lists/records.mjs";

test("reads valid JSON records from nested folders", async () => {
  const valid = { channel: "stable", distribution: "debian", version: "1" };
  const readJson = jest.fn(async (file) =>
    file.endsWith("valid.json") ? valid : { channel: "stable" },
  );
  const readdir = jest.fn(async (directory) => {
    if (directory === "/records")
      return [
        { name: "nested", isDirectory: () => true },
        { name: "notes.txt", isDirectory: () => false },
      ];
    return [
      { name: "valid.json", isDirectory: () => false },
      { name: "partial.json", isDirectory: () => false },
    ];
  });
  await expect(
    readPublicationRecords({ directory: "/records", readJson, readdir }),
  ).resolves.toEqual([valid]);
});

test("ignores missing folders and rethrows other read errors", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  await expect(
    readPublicationRecords({
      directory: "/missing",
      readJson: jest.fn(),
      readdir: async () => {
        throw missing;
      },
    }),
  ).resolves.toEqual([]);
  const denied = Object.assign(new Error("denied"), { code: "EACCES" });
  await expect(
    readPublicationRecords({
      directory: "/denied",
      readJson: jest.fn(),
      readdir: async () => {
        throw denied;
      },
    }),
  ).rejects.toBe(denied);
});
