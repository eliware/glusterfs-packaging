import readPackagingCommit from "./commit.mjs";

export default async function createPackageRecord({
  lane,
  result,
  runId,
  repoRoot,
  run,
  packageRepository,
  validation,
  smoke2,
}) {
  const directBuild = ["buildkit", "kubernetes"].includes(result.build?.provider);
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
    ...(directBuild
      ? { build: result.build }
      : {
          workflow: result.workflow || lane.workflow,
          workflow_run_id: result.run_id || null,
          workflow_url: result.run_id
            ? `https://github.com/eliware/glusterfs-packaging/actions/runs/${result.run_id}`
            : null,
        }),
    validation,
    smoke2,
  };
}
