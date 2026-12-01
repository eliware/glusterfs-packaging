import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import adjustHashbangPatch from "../../../src/package-build/patches/hashbang.mjs";

test("removes the rolling-source hashbang patch", async () => {
  const seriesFile = path.join("/source", "debian/patches/series");
  const completionFile = path.join("/source", "extras/command-completion/gluster.bash");
  const write = jest.fn(async () => {});
  const log = jest.fn();
  await adjustHashbangPatch({
    sourceDir: "/source",
    patchSeries: seriesFile,
    has: async () => true,
    read: async (file) =>
      file === seriesFile ? "05-remove-hashbang.diff\nother.diff\n" : "#!/bin/bash\n\necho ready\n",
    write,
    log,
  });
  expect(write).toHaveBeenNthCalledWith(1, completionFile, "echo ready\n");
  expect(write).toHaveBeenNthCalledWith(2, seriesFile, "other.diff\n");
  expect(log).toHaveBeenCalled();
});

test("keeps historical or missing hashbang patch inputs unchanged", async () => {
  const read = jest.fn(async (file) =>
    file.endsWith("series") ? "05-remove-hashbang.diff\n" : "if pidof glusterd; then\nfi\n",
  );
  const write = jest.fn();
  const input = {
    sourceDir: "/source",
    patchSeries: "/source/series",
    has: async () => true,
    read,
    write,
    log: jest.fn(),
  };
  await adjustHashbangPatch(input);
  await adjustHashbangPatch({ ...input, has: async () => false });
  expect(write).not.toHaveBeenCalled();
});

test("removes an obsolete patch entry when the completion header is already absent", async () => {
  const seriesFile = "/source/debian/patches/series";
  const write = jest.fn(async () => {});
  await adjustHashbangPatch({
    sourceDir: "/source",
    patchSeries: seriesFile,
    has: async () => true,
    read: async (file) => (file === seriesFile ? "05-remove-hashbang.diff\n" : "echo ready\n"),
    write,
    log: jest.fn(),
  });
  expect(write).toHaveBeenCalledTimes(1);
  expect(write).toHaveBeenCalledWith(seriesFile, "");
});
