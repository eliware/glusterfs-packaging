export default function selectCatalogPackages(stableRecords, previewRecords) {
  const packageRecords = [...stableRecords, ...previewRecords].filter((record) => record.package);
  const packageKey = (record) =>
    [record.channel, record.package?.format, record.package?.distribution, record.version]
      .filter(Boolean)
      .join(":");
  const packages = Array.from(
    new Map(packageRecords.map((record) => [packageKey(record), record])).values(),
  ).sort((left, right) =>
    String(right.built || right.generated).localeCompare(String(left.built || left.generated)),
  );
  const stablePackages = stableRecords.filter((record) => record.package);
  const previewPackages = previewRecords
    .filter((record) => record.package)
    .sort((left, right) =>
      String(right.built || right.generated).localeCompare(String(left.built || left.generated)),
    );
  const previews = Array.from(
    new Map(previewPackages.map((record) => [record.candidate, record])).values(),
  ).slice(0, 30);
  return { packages, stablePackages, previews };
}
