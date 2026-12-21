export default function selectRunLanes({
  env,
  dateStamp,
  buildLanes,
  stableTag,
  sourceCommit,
  rollingCommit,
  log,
}) {
  const allLanes = buildLanes({ stableTag, sourceCommit, rollingCommit, date: dateStamp() });
  const selectedLaneIds = env(
    "CONDUCTOR_LANES",
    "epel10-stable,debian-stable,ubuntu-stable,epel10-rolling,debian-rolling,ubuntu-rolling",
  )
    .split(",")
    .map((lane) => lane.trim())
    .filter(Boolean);
  const lanes = allLanes.filter((lane) => selectedLaneIds.includes(lane.id));
  if (!lanes.length) throw new Error(`no conductor lanes selected: ${selectedLaneIds.join(",")}`);
  const unknown = selectedLaneIds.filter((id) => !allLanes.some((lane) => lane.id === id));
  if (unknown.length) throw new Error(`unknown conductor lanes: ${unknown.join(",")}`);
  log("lane selection", selectedLaneIds.join(","));
  return lanes;
}
