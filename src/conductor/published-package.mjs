import path from "node:path";

export default async function findPublishedPackage({
  lane,
  checkpoint,
  packageInputsMatch,
  publishedPackageRoot,
  env,
  exists,
  readFile,
  readdir,
  log,
  repoRoot,
  run,
}) {
  const checkpointPackage =
    checkpoint?.package && packageInputsMatch(checkpoint.package, lane) ? checkpoint.package : null;
  if (!checkpointPackage) return null;
  const root = env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository");
  let packageRoot = publishedPackageRoot(lane);
  const metadataName = lane.format === "rpm" ? "repodata/repomd.xml" : "dists/stable/Release";
  const packageMatches = async (directory) => {
    if (
      !(await exists(path.posix.join(directory, metadataName))) ||
      !(await exists(path.posix.join(directory, "provenance.json")))
    )
      return false;
    try {
      const document = JSON.parse(
        await readFile(path.posix.join(directory, "provenance.json"), "utf8"),
      );
      const record = document.record || document;
      return (
        record.candidate_id === checkpointPackage.candidate_id &&
        record.source?.commit === lane.sourceCommit
      );
    } catch {
      return false;
    }
  };
  if (!(await packageMatches(packageRoot)) && lane.channel === "preview") {
    for (const entry of await readdir(path.posix.dirname(packageRoot), { withFileTypes: true })) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      const candidateRoot = path.posix.join(path.posix.dirname(packageRoot), entry.name);
      if (await packageMatches(candidateRoot)) {
        packageRoot = candidateRoot;
        log(`${lane.id}: reused package checkpoint`, entry.name);
        break;
      }
    }
  }
  if (!(await packageMatches(packageRoot))) {
    log(
      `${lane.id}: package checkpoint stale`,
      `no published package for commit ${lane.sourceCommit.slice(0, 12)}`,
    );
    return null;
  }
  const provenance = path.posix.join(packageRoot, "provenance.json");
  const relativeRoot = path.posix.relative(root, packageRoot).split(path.sep).join("/");
  const candidate = {
    ...checkpointPackage,
    published_root: packageRoot,
    repository: `/${relativeRoot}/`,
    provenance: `/${relativeRoot}/provenance.json`,
  };
  try {
    await run(
      "node",
      [path.posix.join(repoRoot, "bin/verify-provenance.mjs"), path.posix.dirname(provenance)],
      { capture: true },
    );
  } catch (error) {
    log(`${lane.id}: package provenance invalid`, error.message);
    return null;
  }
  return candidate;
}
