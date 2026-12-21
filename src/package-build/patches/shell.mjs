import path from "node:path";

export default async function adjustShellPatch({ sourceDir, patchSeries, has, read, write, log }) {
  const patchName = "08-bash-term-in-posix-shell.diff";
  const files = [
    "tools/gfind_missing_files/gfid_to_path.sh",
    "tools/gfind_missing_files/gfind_missing_files.sh",
  ].map((file) => path.join(sourceDir, file));
  const fileExists = await Promise.all(files.map((file) => has(file)));
  if (!(await has(patchSeries)) || !fileExists.every(Boolean)) return;
  const series = await read(patchSeries, "utf8");
  const texts = await Promise.all(files.map((file) => read(file, "utf8")));
  const headers = texts.map((text) => text.split(/\r?\n/, 1)[0]);
  if (!series.split("\n").some((line) => line.trim() === patchName)) return;
  if (
    !headers.includes("#!/bin/bash") ||
    !headers.every((header) => ["#!/bin/bash", "#!/bin/sh"].includes(header))
  )
    return;
  await Promise.all(
    files.map(async (file, index) => {
      if (texts[index].startsWith("#!/bin/sh"))
        await write(file, texts[index].replace(/^#!\/bin\/sh/, "#!/bin/bash"));
    }),
  );
  await write(
    patchSeries,
    series
      .split("\n")
      .filter((line) => line.trim() !== patchName)
      .join("\n"),
  );
  log("Adjusted Debian shell patch for rolling source layout: " + patchName);
}
