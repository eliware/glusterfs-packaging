import fs from "node:fs";
import storage from "./storage.mjs";

export default function exchange(config = {}, environment = process.env, files = fs) {
  const lanes = ["epel10-stable", "epel10-rolling"];
  const source = storage(files, environment.GLUSTER_EXPECTED_SOURCE, [
    [
      config.workspaceRoot ??
        environment.CONDUCTOR_WORKSPACE_ROOT ??
        "/var/lib/gluster-packaging/workspaces",
      "exchange/workspaces",
    ],
    ...lanes.map((id) => ["/lanes/" + id, "builds/" + id]),
  ]);
  for (const id of lanes) {
    const marker = "/lanes/" + id + "/.lane";
    const info = files.lstatSync(marker);
    if (
      !info.isFile() ||
      info.nlink !== 1 ||
      info.size !== id.length ||
      files.readFileSync(marker, "utf8") !== id
    )
      throw new Error("Invalid lane marker at " + marker);
  }
  const mounts = files
    .readFileSync("/proc/self/mountinfo", "utf8")
    .split("\n")
    .map((s) => s.split(" "))
    .filter((row) => row[4] === "/workspace" || row[4]?.startsWith("/workspace/"));
  if (
    mounts.length !== 1 ||
    mounts[0][mounts[0].indexOf("-") + 1] !== "tmpfs" ||
    mounts[0][4] !== "/workspace"
  )
    throw new Error("A dedicated tmpfs mount is required at /workspace");
  return source;
}
