export default function verifyPackageFiles(lane, files) {
  const names = files.map(({ name }) => name);
  const suffix = lane.format === "rpm" ? ".rpm" : ".deb";
  if (!names.some((name) => name.endsWith(suffix)))
    throw new Error(`${lane.id} BuildKit export has no ${suffix} package`);
  if (lane.format === "rpm" && !names.includes("repodata/repomd.xml"))
    throw new Error(`${lane.id} BuildKit export has no RPM repository metadata`);
  if (lane.format === "deb" && !names.some((name) => name.includes("/Packages.gz")))
    throw new Error(`${lane.id} BuildKit export has no DEB repository index`);
}
