// The builder runs this same check before the package context exists.
export default function storage(fs, source, mounts) {
  if (typeof source !== "string" || !/^[a-zA-Z0-9._-]+:\/[a-zA-Z0-9_-]+$/.test(source))
    throw new Error("GLUSTER_EXPECTED_SOURCE must specify the approved Gluster source");
  const records = fs
    .readFileSync("/proc/self/mountinfo", "utf8")
    .trimEnd()
    .split("\n")
    .map((line) => line.split(" "));
  for (const [point, root] of mounts) {
    const matches = records.filter((row) => row[4] === point || row[4]?.startsWith(point + "/"));
    const row = matches[0] || [];
    const split = row.indexOf("-", 6);
    if (
      !point ||
      !point.startsWith("/") ||
      matches.length !== 1 ||
      row[4] !== point ||
      row[3] !== "/glusterfs-packaging/" + root ||
      split < 6 ||
      row.length !== split + 4 ||
      row[split + 1] !== "fuse.glusterfs" ||
      row[split + 2] !== source
    )
      throw new Error("Gluster mount identity mismatch at " + point);
    fs.accessSync(
      point,
      fs.constants.R_OK | fs.constants.X_OK | (point === "/input" ? 0 : fs.constants.W_OK),
    );
  }
  return source;
}
