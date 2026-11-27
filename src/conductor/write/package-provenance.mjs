import path from "node:path";

export default async function writePackageProvenance({
  lane,
  candidate,
  result,
  validationFile,
  smoke2,
  runId,
  repoRoot,
  run,
  readFile,
  writeFile,
  log,
  packageRepositoryUrl,
}) {
  let validation = null;
  try {
    validation = JSON.parse(await readFile(validationFile, "utf8"));
  } catch {}
  const packageRepository = packageRepositoryUrl(
    lane,
    lane.channel === "preview" ? `${lane.id}-${lane.version}` : "stable",
  );
  const record = {
    kind: "package",
    run_id: runId,
    lane: lane.id,
    channel: lane.channel,
    version: lane.version,
    package_version: lane.packageVersion,
    candidate,
    candidate_id: `${lane.id}-${lane.version}`,
    repository: packageRepository,
    provenance: `${packageRepository}provenance.json`,
    source: { ref: lane.sourceRef, commit: lane.sourceCommit },
    packaging_commit: (
      await run("git", ["rev-parse", "HEAD"], { capture: true, cwd: repoRoot })
    ).stdout.trim(),
    workflow: result.workflow || lane.workflow,
    workflow_run_id: result.run_id || null,
    workflow_url: result.run_id
      ? `https://github.com/eliware/glusterfs-packaging/actions/runs/${result.run_id}`
      : null,
    validation,
    smoke2,
  };
  await writeFile(
    path.join(candidate, ".provenance-record.json"),
    `${JSON.stringify(record, null, 2)}\n`,
  );
  log(`${lane.id}: package provenance record prepared`);
}
