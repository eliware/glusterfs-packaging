import path from "node:path";
import adjustHashbangPatch from "./patches/hashbang.mjs";
import adjustShellPatch from "./patches/shell.mjs";
import adjustUbuntuPackages from "./patches/ubuntu.mjs";

export default async function adjustDebSource(options) {
  const { sourceDir, target, has, read, write, log } = options;
  const patchSeries = path.join(sourceDir, "debian/patches/series");
  await adjustHashbangPatch({ sourceDir, patchSeries, has, read, write, log });
  await adjustShellPatch({ sourceDir, patchSeries, has, read, write, log });
  if (target === "ubuntu") await adjustUbuntuPackages({ sourceDir, has, read, write });
}
