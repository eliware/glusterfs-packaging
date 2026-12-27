import path from "node:path";

export default async function verifyImagePublicationMetadata({
  lane,
  packageCheckpoint,
  skipPublication,
  publishedRepositoryPath,
  exists,
  run,
  log,
}) {
  if (skipPublication) return {};
  const publishedMetadata = packageCheckpoint?.published_root
    ? path.join(
        packageCheckpoint.published_root,
        lane.format === "rpm" ? "repodata/repomd.xml" : "dists/stable/Release",
      )
    : publishedRepositoryPath(lane);
  if (!(await exists(publishedMetadata)))
    throw new Error(`${lane.id}: published package metadata is missing at ${publishedMetadata}`);
  if (lane.format !== "rpm") {
    log(`${lane.id}: verified published DEB metadata`, publishedMetadata);
    return {};
  }
  const publishedRpmMetadataSha256 = (
    await run("sha256sum", [publishedMetadata], { capture: true })
  ).stdout.split(/\s+/)[0];
  log(`${lane.id}: verified published RPM metadata`, publishedRpmMetadataSha256);
  return { publishedRpmMetadataSha256 };
}
