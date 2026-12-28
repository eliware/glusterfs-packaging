import { createHash } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import listCandidateFiles from "../../../src/conductor/workflow/candidate-files.mjs";

const file = (name, kind = "file") => ({
  name,
  isSymbolicLink: () => kind === "link",
  isDirectory: () => kind === "directory",
  isFile: () => kind === "file",
});
const input = (overrides = {}) => ({
  root: "/candidate",
  maximumBytes: 100,
  maximumEntries: 10,
  maximumDepth: 4,
  readdir: async () => [],
  stat: async () => ({ size: 7 }),
  readFile: async () => Buffer.from("package"),
  ...overrides,
});

test("lists nested files with their content and SHA-256 digest", async () => {
  const data = Buffer.from("package");
  await expect(
    listCandidateFiles(
      input({
        readdir: async (directory) =>
          directory === "/candidate" ? [file("rpm", "directory")] : [file("package.rpm")],
        readFile: async () => data,
      }),
    ),
  ).resolves.toEqual([
    {
      name: "rpm/package.rpm",
      data,
      sha256: createHash("sha256").update(data).digest("hex"),
    },
  ]);
});

test("rejects links and special files", async () => {
  await expect(
    listCandidateFiles(input({ readdir: async () => [file("link", "link")] })),
  ).rejects.toThrow("symbolic link");
  await expect(
    listCandidateFiles(input({ readdir: async () => [file("fifo", "special")] })),
  ).rejects.toThrow("special file");
});

test("enforces the byte, depth, and entry limits", async () => {
  await expect(
    listCandidateFiles(
      input({
        maximumBytes: 3,
        readdir: async () => [file("large")],
        stat: async () => ({ size: 4 }),
      }),
    ),
  ).rejects.toThrow("size limit");
  await expect(
    listCandidateFiles(
      input({
        maximumBytes: 3,
        readdir: async () => [file("large")],
        stat: async () => ({ size: 3 }),
        readFile: async () => Buffer.from("four"),
      }),
    ),
  ).rejects.toThrow("size limit");
  await expect(
    listCandidateFiles(
      input({ maximumDepth: 0, readdir: async () => [file("nested", "directory")] }),
    ),
  ).rejects.toThrow("directory depth limit");
  await expect(
    listCandidateFiles(
      input({ maximumEntries: 1, readdir: async () => [file("one"), file("two")] }),
    ),
  ).rejects.toThrow("file count limit");
});

test("applies default limits before reading large exported files", async () => {
  const readFile = jest.fn(async () => Buffer.alloc(0));
  await expect(
    listCandidateFiles({
      root: "/candidate",
      readdir: async () => [file("large.rpm")],
      stat: async () => ({ size: 1024 ** 3 + 1 }),
      readFile,
    }),
  ).rejects.toThrow("1 GiB size limit");
  expect(readFile).not.toHaveBeenCalled();
});
