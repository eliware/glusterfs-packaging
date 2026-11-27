import path from "node:path";
export default async function buildCatalogLists({ root, channel, record, readJson, readdir }) {
  const readRecordFiles = async (directory) => {
    const records = [];
    const walk = async (current) => {
      let entries;
      try {
        entries = await readdir(current, { withFileTypes: true });
      } catch (error) {
        if (error.code === "ENOENT") return;
        throw error;
      }
      for (const entry of entries) {
        const file = path.posix.join(current, entry.name);
        if (entry.isDirectory()) await walk(file);
        else if (entry.name.endsWith(".json")) {
          const item = await readJson(file);
          if (item?.channel && item?.distribution && item?.version) records.push(item);
        }
      }
    };
    await walk(directory);
    return records;
  };
  const stableRecords = root
    ? await readRecordFiles(path.posix.join(root, "metadata/records/stable"))
    : channel === "stable"
      ? [record]
      : [];
  const previewRecords = root
    ? await readRecordFiles(path.posix.join(root, "metadata/records/preview"))
    : channel === "preview"
      ? [record]
      : [];
  const byDate = (items) =>
    [...items].sort((a, b) =>
      String(b.built || b.generated).localeCompare(String(a.built || a.generated)),
    );
  const stable = byDate(stableRecords)[0] || null;
  const previews = Array.from(
    new Map(byDate(previewRecords).map((item) => [item.candidate, item])).values(),
  ).slice(0, 30);
  const previousCatalog = root
    ? await readJson(path.posix.join(root, "metadata/catalog.json"))
    : null;
  const previousPackages = root
    ? await readJson(path.posix.join(root, "metadata/packages.json"))
    : null;
  const packageKey = (item) =>
    [item.channel, item.package?.format, item.package?.distribution, item.version]
      .filter(Boolean)
      .join(":");
  const packages = Array.from(
    new Map(
      [
        ...(previousPackages?.packages || []),
        ...[...stableRecords, ...previewRecords].filter((item) => item.package),
      ].map((item) => [packageKey(item), item]),
    ).values(),
  ).sort((a, b) => String(b.built || b.generated).localeCompare(String(a.built || a.generated)));
  const images = Array.from(
    new Map(
      [
        ...(previousCatalog?.images || []),
        ...stableRecords.filter((item) => item.image),
        ...previewRecords.filter((item) => item.image),
      ]
        .filter((item) => item?.image?.repository && item?.image?.digest)
        .map((item) => [item.image.digest, item]),
    ).values(),
  ).sort((a, b) => String(b.built).localeCompare(String(a.built)));
  return { stable, previews, packages, images };
}
