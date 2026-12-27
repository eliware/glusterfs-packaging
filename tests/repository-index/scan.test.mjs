import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { expect, jest, test } from "@jest/globals";
import scanRepository from "../../src/repository-index/scan.mjs";

test("scans nested directories and excludes publication state", async () => {
  const deps = {
    readDir: async (dir) =>
      (dir === "/repo"
        ? [".generations", "publication.lock", ".hidden", "child", "README.md"]
        : ["z.rpm", "a.rpm"]
      ).map((name) => ({
        name,
      })),
    lstat: async (file) => ({
      isSymbolicLink: () => false,
      isDirectory: () => file.endsWith("child"),
      size: 3,
      mtime: new Date(0),
    }),
    createHash,
    createReadStream: () => Readable.from(["abc"]),
    readMetadata: async () => {
      throw Object.assign(new Error("missing"), { code: "ENOENT" });
    },
    log: jest.fn(),
  };
  const result = await scanRepository("/repo", deps);
  expect(result["/"].entries.map(({ name }) => name)).toEqual(["child", "README.md"]);
  expect(result["/child/"].entries.map(({ name }) => name)).toEqual(["a.rpm", "z.rpm"]);
  expect(result["/child/"].entries[0]).toMatchObject({ name: "a.rpm", package: { format: "rpm" } });
});

test("rejects repository symbolic links", async () => {
  await expect(
    scanRepository("/repo", {
      readDir: async () => [{ name: "outside" }],
      lstat: async () => ({ isSymbolicLink: () => true }),
      createHash,
      createReadStream: () => Readable.from([]),
      readMetadata: async () => ({}),
      log: jest.fn(),
    }),
  ).rejects.toThrow("reject symbolic link in repository");
});

test("wraps repository directory and path inspection failures", async () => {
  await expect(
    scanRepository("/repo", {
      readDir: async () => {
        throw new Error("read denied");
      },
      lstat: jest.fn(),
      createHash,
      createReadStream: () => Readable.from([]),
      readMetadata: async () => ({}),
      log: jest.fn(),
    }),
  ).rejects.toThrow("read repository directory");
  await expect(
    scanRepository("/repo", {
      readDir: async () => [{ name: "file.rpm" }],
      lstat: async () => {
        throw new Error("inspect denied");
      },
      createHash,
      createReadStream: () => Readable.from([]),
      readMetadata: async () => ({}),
      log: jest.fn(),
    }),
  ).rejects.toThrow("inspect repository path");
});
