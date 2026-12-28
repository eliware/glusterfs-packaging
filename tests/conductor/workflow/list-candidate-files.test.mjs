import { createHash } from "node:crypto";
import { test, expect, jest } from "@jest/globals";
import listCandidateFiles from "../../../src/conductor/workflow/list-candidate-files.mjs";

const entry = (name, type) => ({
  name,
  isSymbolicLink: () => type === "link",
  isDirectory: () => type === "directory",
  isFile: () => type === "file",
});

test("lists nested regular files with relative names and SHA256 hashes", async () => {
  const readdir = jest.fn(async (directory) =>
    directory === "/candidate" ? [entry("rpm", "directory")] : [entry("package.rpm", "file")],
  );
  const readFile = jest.fn(async () => Buffer.from("rpm-content"));
  const stat = jest.fn(async () => ({ size: 11 }));
  const result = await listCandidateFiles({ root: "/candidate", readdir, stat, readFile });
  expect(result).toEqual([
    {
      name: "rpm/package.rpm",
      data: Buffer.from("rpm-content"),
      sha256: createHash("sha256").update("rpm-content").digest("hex"),
    },
  ]);
  expect(readdir).toHaveBeenCalledTimes(2);
});

test("rejects links and special files", async () => {
  const readFile = jest.fn();
  await expect(
    listCandidateFiles({
      root: "/candidate",
      readdir: async () => [entry("link", "link")],
      readFile,
    }),
  ).rejects.toThrow("symbolic link");
  await expect(
    listCandidateFiles({
      root: "/candidate",
      readdir: async () => [entry("fifo", "special")],
      readFile,
    }),
  ).rejects.toThrow("special file");
  expect(readFile).not.toHaveBeenCalled();
});

test("rejects output that exceeds the archive reader limit", async () => {
  await expect(
    listCandidateFiles({
      root: "/candidate",
      maximumBytes: 3,
      readdir: async () => [entry("package.rpm", "file")],
      stat: async () => ({ size: 4 }),
      readFile: async () => Buffer.from("four"),
    }),
  ).rejects.toThrow("size limit");
  await expect(
    listCandidateFiles({
      root: "/candidate",
      maximumBytes: 3,
      readdir: async () => [entry("package.rpm", "file")],
      stat: async () => ({ size: 3 }),
      readFile: async () => Buffer.from("four"),
    }),
  ).rejects.toThrow("size limit");
});

test("limits candidate depth and entry count", async () => {
  await expect(
    listCandidateFiles({
      root: "/candidate",
      maximumDepth: 0,
      readdir: async () => [entry("nested", "directory")],
      readFile: jest.fn(),
    }),
  ).rejects.toThrow("directory depth limit");
  await expect(
    listCandidateFiles({
      root: "/candidate",
      maximumEntries: 1,
      readdir: async () => [entry("one", "file"), entry("two", "file")],
      stat: async () => ({ size: 1 }),
      readFile: async () => Buffer.from("x"),
    }),
  ).rejects.toThrow("file count limit");
});
