import readPackagingCommit from "./commit.mjs";

export default async function createPackageRecord({
  lane,
  result,
  runId,
  repoRoot,
  run,
  packageRepository,
  validation,
}) {
  if (result.build?.provider !== "conductor") throw new Error("Expected conductor build proof");
  return {
    kind: "package",
    run_id: runId,
    lane: lane.id,
    channel: lane.channel,
    version: lane.version,
    package_version: lane.packageVersion,
    candidate_id: `${lane.id}-${lane.version}`,
    repository: packageRepository,
    provenance: `${packageRepository}provenance.json`,
    source: { ref: lane.sourceRef, commit: lane.sourceCommit },
    packaging_commit: await readPackagingCommit({ repoRoot, run }),
    build: result.build,
    validation,
  };
}
