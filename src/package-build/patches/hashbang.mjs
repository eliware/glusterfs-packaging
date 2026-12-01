import path from "node:path";

export default async function adjustHashbangPatch({
  sourceDir,
  patchSeries,
  has,
  read,
  write,
  log,
}) {
  const completionFile = path.join(sourceDir, "extras/command-completion/gluster.bash");
  const patchName = "05-remove-hashbang.diff";
  if (!(await has(patchSeries)) || !(await has(completionFile))) return;
  const series = await read(patchSeries, "utf8");
  const completion = await read(completionFile, "utf8");
  const hasHistoricalContext = completion.includes("if pidof glusterd");
  if (!series.split("\n").some((line) => line.trim() === patchName) || hasHistoricalContext) return;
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
