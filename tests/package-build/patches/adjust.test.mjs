import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import adjustDebSource from "../../../src/package-build/patches/adjust.mjs";

test("leaves absent Debian patch files unchanged", async () => {
  const write = jest.fn();
  const log = jest.fn();
  await adjustDebSource({
    sourceDir: "/source",
    target: "debian",
    has: jest.fn(async () => false),
    read: jest.fn(),
    write,
    log,
  });
  expect(write).not.toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
});

test("coordinates hashbang, shell, and Ubuntu package adjustments", async () => {
  const source = "/source";
  const seriesFile = path.join(source, "debian/patches/series");
  const completionFile = path.join(source, "extras/command-completion/gluster.bash");
  const shellFile = path.join(source, "tools/gfind_missing_files/gfind_missing_files.sh");
  const reads = new Map([
    [seriesFile, "05-remove-hashbang.diff\n08-bash-term-in-posix-shell.diff\n"],
    [completionFile, "#!/bin/bash\n\necho ready\n"],
    [path.join(source, "tools/gfind_missing_files/gfid_to_path.sh"), "#!/bin/bash\none"],
    [shellFile, "#!/bin/sh\ntwo"],
    [path.join(source, "debian/control"), "Depends: libaio1\n"],
  ]);
  const write = jest.fn(async () => {});
  const has = jest.fn(async (file) => !file.endsWith("shlibs.local"));
  await adjustDebSource({
    sourceDir: source,
    target: "ubuntu",
    has,
    read: async (file) => reads.get(file) || "",
    write,
    log: jest.fn(),
  });
  expect(write).toHaveBeenCalledWith(completionFile, "echo ready\n");
  expect(write).toHaveBeenCalledWith(shellFile, "#!/bin/bash\ntwo");
  expect(write).toHaveBeenCalledWith(path.join(source, "debian/control"), "Depends: libaio1t64\n");
});
