export default function selectRunLanes({
  env,
  previous,
  dateStamp,
  buildLanes,
  stableTag,
  sourceCommit,
  rollingCommit,
  log,
}) {
  const allLanes = buildLanes({ stableTag, sourceCommit, rollingCommit, date: dateStamp() });
  const selectedLaneIds = env("CONDUCTOR_LANES", "epel10-stable,epel10-rolling")
    .split(",")
    .map((lane) => lane.trim())
    .filter(Boolean);
  const lanes = allLanes
    .filter((lane) => selectedLaneIds.includes(lane.id))
    .sort((a, b) => Number(a.channel === "preview") - Number(b.channel === "preview"));
  if (!lanes.length) throw new Error(`no conductor lanes selected: ${selectedLaneIds.join(",")}`);
  const unknown = selectedLaneIds.filter((id) => !allLanes.some((lane) => lane.id === id));
  if (unknown.length) throw new Error(`unknown conductor lanes: ${unknown.join(",")}`);
  log("lane selection", selectedLaneIds.join(","));
  return lanes.map((lane) => {
    const checkpoint = previous?.checkpoints[lane.id];
    const pending = checkpoint?.package_candidate;
    const saved =
      !pending && checkpoint?.package?.status === "published" ? checkpoint.package : pending;

    if (
      lane.channel !== "preview" ||
      !["smoke-test-passed", "publication-ready", "published"].includes(saved?.status) ||
      saved.source_commit !== rollingCommit
    )
      return lane;
    const date = saved.build.version.split("-")[0];
    if (!/^\d{4}\.\d{2}\.\d{2}$/.test(date)) throw new Error("Invalid saved preview date");
    return buildLanes({ stableTag, sourceCommit, rollingCommit, date }).find(
      (item) => item.id === lane.id,
    );
  });
}
