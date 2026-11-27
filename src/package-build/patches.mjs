import path from "node:path";

export default async function adjustDebSource(options) {
  const { sourceDir, target, has, read, write, log } = options;
  const patchSeries = path.join(sourceDir, "debian/patches/series");
  const completionFile = path.join(sourceDir, "extras/command-completion/gluster.bash");
  if ((await has(patchSeries)) && (await has(completionFile))) {
    const patchName = "05-remove-hashbang.diff";
    const series = await read(patchSeries, "utf8");
    const completion = await read(completionFile, "utf8");
    const hasHistoricalContext = completion.includes("if pidof glusterd");
    if (series.split("\n").some((line) => line.trim() === patchName) && !hasHistoricalContext) {
      const cleaned = completion.replace(/^#!\/bin\/bash\n\n/, "");
      if (cleaned !== completion) await write(completionFile, cleaned);
      await write(
        patchSeries,
        series
          .split("\n")
          .filter((line) => line.trim() !== patchName)
          .join("\n"),
      );
      log("Adjusted Debian hashbang patch for rolling source layout: " + patchName);
    }
  }
  await adjustShellPatch({ sourceDir, patchSeries, has, read, write, log });
  if (target === "ubuntu") await adjustUbuntuPackages({ sourceDir, has, read, write });
}

async function adjustShellPatch({ sourceDir, patchSeries, has, read, write, log }) {
  const patchName = "08-bash-term-in-posix-shell.diff";
  const files = [
    "tools/gfind_missing_files/gfid_to_path.sh",
    "tools/gfind_missing_files/gfind_missing_files.sh",
  ].map((file) => path.join(sourceDir, file));
  const fileExists = await Promise.all(files.map((file) => has(file)));
  if (!(await has(patchSeries)) || !fileExists.every(Boolean)) return;
  const series = await read(patchSeries, "utf8");
  const texts = await Promise.all(files.map((file) => read(file, "utf8")));
  const mixedState =
    texts.some((text) => text.startsWith("#!/bin/bash")) &&
    texts.some((text) => text.startsWith("#!/bin/sh"));
  if (!series.split("\n").some((line) => line.trim() === patchName) || !mixedState) return;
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

async function adjustUbuntuPackages({ sourceDir, has, read, write }) {
  const control = path.join(sourceDir, "debian/control");
  const controlText = await read(control, "utf8");
  await write(control, controlText.replaceAll("libaio1", "libaio1t64"));
  const shlibsLocal = path.join(sourceDir, "debian/shlibs.local");
  const shlibsText = (await has(shlibsLocal)) ? await read(shlibsLocal, "utf8") : "";
  const override = "libaio 1 libaio1t64 (>= 0.3.93)";
  if (!shlibsText.split("\n").some((line) => line.trim() === override))
    await write(
      shlibsLocal,
      `${shlibsText}${shlibsText.endsWith("\n") || !shlibsText ? "" : "\n"}${override}\n`,
    );
}
