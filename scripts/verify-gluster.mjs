import assert from "node:assert/strict";
import exchange from "../src/conductor/package/jobs/exchange.mjs";

const source = "fixture:/approved";
const lanes = ["epel10-stable", "epel10-rolling"];
const row = (mount, root) =>
  "42 1 0:7 /glusterfs-packaging/" + root + " " + mount + " rw - fuse.glusterfs " + source + " rw";
const mounts = [
  row("/work", "exchange/workspaces"),
  ...lanes.map((lane) => row("/lanes/" + lane, "builds/" + lane)),
  "45 1 0:8 / /workspace rw - tmpfs tmpfs rw",
];
function inspect(rows, marker = (file) => file.split("/")[2]) {
  const files = {
    constants: { R_OK: 4, X_OK: 1, W_OK: 2 },
    accessSync: () => {},
    lstatSync: (file) => ({ isFile: () => true, nlink: 1, size: marker(file).length }),
    readFileSync: (file) => (file.endsWith(".lane") ? marker(file) : rows.join("\n")),
  };
  return exchange({ workspaceRoot: "/work" }, { GLUSTER_EXPECTED_SOURCE: source }, files);
}
assert.equal(inspect(mounts), source);
for (const index of [0, 1, 2]) {
  for (const wrong of [
    mounts[index].replace(source, "other:/volume"),
    mounts[index].replace("fuse.glusterfs", "ext4"),
    mounts[index].replace("glusterfs-packaging", "other"),
  ]) {
    const altered = [...mounts];
    altered[index] = wrong;
    assert.throws(() => inspect(altered), /mount identity/);
  }
}
assert.throws(() => inspect(mounts, () => lanes[0]), /marker/);
assert.throws(() => inspect(mounts.slice(0, 3)), /tmpfs/);
console.log(
  "Synthetic storage checks passed for the candidate volume, both lanes and the RAM disk.",
);
