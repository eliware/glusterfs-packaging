export default function mergePackageRecords({
  previousPackages = [],
  stableRecords,
  previewRecords,
}) {
  const packageKey = (item) =>
    [
      item.channel,
      item.package?.format,
      item.package?.distribution,
      item.package?.suite,
      item.package?.version,
      item.candidate,
      item.version,
    ]
      .filter(Boolean)
      .join(":");
  return Array.from(
    new Map(
      [
        ...previousPackages,
        ...[...stableRecords, ...previewRecords].filter((item) => item.package),
      ].map((item) => [packageKey(item), item]),
    ).values(),
  ).sort((a, b) => String(b.built || b.generated).localeCompare(String(a.built || a.generated)));
}
