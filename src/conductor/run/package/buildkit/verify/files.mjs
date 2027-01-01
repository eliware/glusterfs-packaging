export default function verifyPackageFiles(lane, files) {
  const names = files.map(({ name }) => name);
  const suffix = ".rpm";
  if (!names.some((name) => name.endsWith(suffix)))
    throw new Error(`${lane.id} Package export has no ${suffix} package`);
  if (!names.includes("repodata/repomd.xml"))
    throw new Error(`${lane.id} Package export has no RPM repository metadata`);
}
