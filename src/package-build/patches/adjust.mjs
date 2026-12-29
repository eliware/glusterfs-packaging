import path from "node:path";
import adjustSystemd from "./systemd.mjs";
import adjustHashbangPatch from "./hashbang.mjs";
import adjustShellPatch from "./shell.mjs";
import adjustUbuntuPackages from "./ubuntu.mjs";

export default async function adjustDebSource(options) {
  const { sourceDir, target, has, read, write, log } = options;
  const patchSeries = path.join(sourceDir, "debian/patches/series");
  await adjustSystemd({ sourceDir, patchSeries, has, read, write });
  await adjustHashbangPatch({ sourceDir, patchSeries, has, read, write, log });
  await adjustShellPatch({ sourceDir, patchSeries, has, read, write, log });
  if (target === "ubuntu") await adjustUbuntuPackages({ sourceDir, has, read, write });
}
