import path from "node:path";

export default async function createPackageRecord({
  packageCheckpoint,
  skipPublication,
  lane,
  baseImageReference,
  baseDigest,
  packageRepositoryUrl,
  smoke,
  result,
  smoke2,
  candidate,
  run,
}) {
  if (packageCheckpoint) return undefined;
  const record = {
    status: skipPublication ? "candidate" : "published",
    source_commit: lane.sourceCommit,
    base_image: baseImageReference(lane),
    base_image_digest: baseDigest(lane),
    version: lane.version,
    package_version: lane.packageVersion,
    candidate_id: `${lane.id}-${lane.version}`,
    provenance: `${packageRepositoryUrl(lane)}provenance.json`,
    validation: smoke,
    smoke1: result.validation || null,
    smoke2,
    build: result,
  };
  if (lane.format === "rpm" && !skipPublication)
    record.rpm_metadata_sha256 = (
      await run("sha256sum", [path.join(candidate, "rpm/repodata/repomd.xml")], {
        capture: true,
      })
    ).stdout.split(/\s+/)[0];
  return record;
}
