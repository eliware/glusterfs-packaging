import findShellPatchEligibility from "./shell-eligibility.mjs";

export default async function adjustShellPatch({ sourceDir, patchSeries, has, read, write, log }) {
  const eligible = await findShellPatchEligibility({ sourceDir, patchSeries, has, read });
  if (!eligible) return;
  const { files, texts, series, patchName } = eligible;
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
