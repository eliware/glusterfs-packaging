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
}) {
  if (packageCheckpoint) return undefined;
  const record = {
    status: skipPublication ? "candidate" : "published",
    source_commit: lane.sourceCommit,
    base_image: baseImageReference(lane),
    base_image_digest: baseDigest(lane),
    version: lane.version,
    package_version: lane.packageVersion,
    builder_image: result.builder_image,
    candidate_id: `${lane.id}-${lane.version}`,
    provenance: `${packageRepositoryUrl(lane)}provenance.json`,
    validation: smoke,
    smoke1: result.validation || null,
    smoke2,
    build: result,
  };
  return record;
}
