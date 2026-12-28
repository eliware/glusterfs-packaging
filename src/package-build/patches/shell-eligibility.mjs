import path from "node:path";

export default async function findShellPatchEligibility({ sourceDir, patchSeries, has, read }) {
  const patchName = "08-bash-term-in-posix-shell.diff";
  const files = [
    "tools/gfind_missing_files/gfid_to_path.sh",
    "tools/gfind_missing_files/gfind_missing_files.sh",
  ].map((file) => path.join(sourceDir, file));
  if (
    !(await has(patchSeries)) ||
    !(await Promise.all(files.map((file) => has(file)))).every(Boolean)
  )
    return null;
  const series = await read(patchSeries, "utf8");
  const texts = await Promise.all(files.map((file) => read(file, "utf8")));
  const headers = texts.map((text) => text.split(/\r?\n/, 1)[0]);
  if (!series.split("\n").some((line) => line.trim() === patchName)) return null;
  if (
    !headers.includes("#!/bin/bash") ||
    !headers.every((header) => ["#!/bin/bash", "#!/bin/sh"].includes(header))
  )
    return null;
  return { files, texts, series, patchName };
}
