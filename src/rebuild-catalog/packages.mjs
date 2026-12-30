import uniqueNewest from "./packages/newest.mjs";
import selectPreviews from "./packages/previews.mjs";
export default function selectCatalogPackages(stableRecords, previewRecords) {
  const packageRecords = [...stableRecords, ...previewRecords].filter((record) => record.package);
  const packageKey = (record) =>
    [
      record.channel,
      record.package?.format,
      record.package?.distribution,
      record.package?.suite,
      record.package?.version,
      record.candidate,
      record.version,
    ]
      .filter(Boolean)
      .join(":");
  const packages = uniqueNewest(packageRecords, packageKey);
  const stablePackages = stableRecords.filter((record) => record.package);
  const previews = selectPreviews(previewRecords);
  return { packages, stablePackages, previews };
}
