import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import adjustShellPatch from "../../../src/package-build/patches/shell.mjs";

const source = "/source";
const seriesFile = path.join(source, "debian/patches/series");
const files = [
  path.join(source, "tools/gfind_missing_files/gfid_to_path.sh"),
  path.join(source, "tools/gfind_missing_files/gfind_missing_files.sh"),
];

test("normalizes mixed shell headers and removes the conflicting patch", async () => {
  const contents = new Map([
    [files[0], "#!/bin/bash\none"],
    [files[1], "#!/bin/sh\ntwo"],
  ]);
  const write = jest.fn(async () => {});
  const log = jest.fn();
  await adjustShellPatch({
    sourceDir: source,
    patchSeries: seriesFile,
    has: async () => true,
    read: async (file) =>
      file === seriesFile ? "08-bash-term-in-posix-shell.diff\n" : contents.get(file),
    write,
    log,
  });
  expect(write).toHaveBeenCalledWith(files[1], "#!/bin/bash\ntwo");
  expect(write).toHaveBeenCalledWith(seriesFile, "");
  expect(log).toHaveBeenCalled();
});

test("removes only the series entry when both scripts already use Bash", async () => {
  const write = jest.fn();
  await adjustShellPatch({
    sourceDir: source,
    patchSeries: seriesFile,
    has: async () => true,
    read: async (file) =>
      file === seriesFile
        ? "before.diff\n08-bash-term-in-posix-shell.diff\nafter.diff\n"
        : "#!/bin/bash\n",
    write,
    log: jest.fn(),
  });
  expect(write.mock.calls).toEqual([[seriesFile, "before.diff\nafter.diff\n"]]);
});

test("keeps the patch when both scripts use sh", async () => {
  const write = jest.fn();
  await adjustShellPatch({
    sourceDir: source,
    patchSeries: seriesFile,
    has: async () => true,
    read: async (file) =>
      file === seriesFile ? "08-bash-term-in-posix-shell.diff\n" : "#!/bin/sh\n",
    write,
    log: jest.fn(),
  });
  expect(write).not.toHaveBeenCalled();
});

test("skips absent files and missing patch entries", async () => {
  const read = jest.fn(async () => "#!/bin/bash\n");
  const write = jest.fn();
  const input = {
    sourceDir: source,
    patchSeries: seriesFile,
    has: async () => true,
    read,
    write,
    log: jest.fn(),
  };
  await adjustShellPatch({ ...input, has: async (file) => !file.endsWith(".sh") });
  await adjustShellPatch(input);
  expect(write).not.toHaveBeenCalled();
});
