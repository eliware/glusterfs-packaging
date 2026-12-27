import { expect, test } from "@jest/globals";
import listCandidateFiles from "../../../src/conductor/package/candidate-files.mjs";

test("lists files recursively relative to the candidate directory", async () => {
  const readdir = async (directory) => {
    if (directory === "/candidate")
      return [
        { name: "nested", isDirectory: () => true, isFile: () => false },
        { name: "package.rpm", isDirectory: () => false, isFile: () => true },
      ];
    return [{ name: "manifest.json", isDirectory: () => false, isFile: () => true }];
  };
  await expect(listCandidateFiles("/candidate", readdir)).resolves.toEqual([
    "nested/manifest.json",
    "package.rpm",
  ]);
});

test("returns no files when the candidate directory is missing", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  await expect(
    listCandidateFiles("/missing", async () => Promise.reject(missing)),
  ).resolves.toEqual([]);
});

test("uses the filesystem reader by default", async () => {
  await expect(listCandidateFiles(`/tmp/candidate-files-${process.pid}-missing`)).resolves.toEqual(
    [],
  );
});

test("rejects links and special filesystem entries", async () => {
  await expect(
    listCandidateFiles("/candidate", async () => [
      { name: "link", isDirectory: () => false, isFile: () => false },
    ]),
  ).rejects.toThrow("candidate directory contains a link or special file: link");
});

test("propagates filesystem errors other than missing directories", async () => {
  const denied = Object.assign(new Error("storage denied"), { code: "EACCES" });
  await expect(
    listCandidateFiles("/candidate", async () => Promise.reject(denied)),
  ).rejects.toThrow("storage denied");
});
