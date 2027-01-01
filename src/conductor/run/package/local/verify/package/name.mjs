const packages = new Set([
  "glusterfs",
  "python3-gluster",
  ..."cli client client-xlators cloudsync-plugins common events extra-xlators fuse ganesha geo-replication gnfs regression-tests resource-agents selinux server thin-arbiter"
    .split(" ")
    .map((part) => "glusterfs-" + part),
  ...["gfapi", "gfchangelog", "gfrpc", "gfxdr", "glusterfs"].flatMap((lib) =>
    ["", "0", "-dev", "-devel"].map((suffix) => "lib" + lib + suffix),
  ),
]);
export default function isGlusterPackageName(name) {
  return packages.has(String(name).replace(/-(?:debuginfo|dbgsym|debugsource)$/, ""));
}
