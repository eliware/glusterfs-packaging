import path from "node:path";

export default async function validatePackage({
  lane,
  value,
  publicationRoot,
  publishedPackageRoot,
  fileExists,
  resolvePublicationFile,
  checkMetadata,
  checkMetadataDocument,
  checkValidationRecord,
  failures,
}) {
  const packageRoot = value.package?.published_root || publishedPackageRoot(lane);
  const packageMetadata = path.join(
    packageRoot,
    lane.format === "rpm" ? "repodata/repomd.xml" : "dists/stable/Release",
  );
  if (!(await fileExists(packageMetadata)))
    failures.push(`${lane.id}: missing published package metadata`);
  const packageRecord = value.package;
  if (!packageRecord?.provenance) failures.push(`${lane.id}: missing package provenance link`);
  else {
    const packageProvenance = await checkMetadata(
      resolvePublicationFile(publicationRoot, packageRecord.provenance),
      `${lane.id} package provenance`,
      ["schema", "record", "files", "checksums_sha256"],
    );
    if (packageProvenance?.record?.run_id === null)
      failures.push(`${lane.id}: package provenance run_id is null`);
  }
  try {
    checkMetadataDocument(value.smoke, `${lane.id} package validation`, [
      "run_id",
      "checks",
      "distributions",
    ]);
    checkValidationRecord(value.smoke, {
      coreField: "package_core",
      label: `${lane.id} package`,
    });
  } catch (error) {
    failures.push(`${lane.id}: ${error.message}`);
  }
}
