export default function selectCatalogPackages(stableRecords, previewRecords) {
  const packageRecords = [...stableRecords, ...previewRecords].filter((record) => record.package);
  const newestFirst = (left, right) =>
    String(right.built || right.generated).localeCompare(String(left.built || left.generated)) ||
    JSON.stringify(left).localeCompare(JSON.stringify(right));
  const uniqueNewest = (records, key) => {
    const selected = new Map();
    for (const record of [...records].sort(newestFirst))
      if (!selected.has(key(record))) selected.set(key(record), record);
    return [...selected.values()];
  };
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
  const packages = uniqueNewest(packageRecords, packageKey).sort(newestFirst);
  const stablePackages = stableRecords.filter((record) => record.package);
  const previewPackages = previewRecords.filter((record) => record.package).sort(newestFirst);
  const previews = uniqueNewest(previewPackages, (record) => record.candidate).slice(0, 30);
  return { packages, stablePackages, previews };
}
