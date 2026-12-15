import removeChildren from "./children.mjs";

export default async function resetWorkspaces({
  workspaceRoot,
  clearCcache,
  makeDirectory,
  list,
  remove,
}) {
  const laneIds = new Set([
    "epel10-stable",
    "epel10-rolling",
    "debian-stable",
    "debian-rolling",
    "ubuntu-stable",
    "ubuntu-rolling",
  ]);
  const workspaceConductorRoot = `${workspaceRoot}/conductor`;
  const workspaceLanesRoot = `${workspaceConductorRoot}/workspaces`;
  await makeDirectory(workspaceLanesRoot, { recursive: true });
  await removeChildren(workspaceRoot, new Set(["conductor"]), { list, remove });
  await removeChildren(workspaceConductorRoot, new Set(["workspaces"]), { list, remove });
  for (const entry of await list(workspaceLanesRoot, {
    withFileTypes: true,
  })) {
    const laneRoot = `${workspaceLanesRoot}/${entry.name}`;
    if (!entry.isDirectory() || !laneIds.has(entry.name)) {
      await remove(laneRoot, { recursive: true, force: true });
      continue;
    }
    await removeChildren(laneRoot, clearCcache ? new Set() : new Set(["ccache"]), { list, remove });
  }
}
