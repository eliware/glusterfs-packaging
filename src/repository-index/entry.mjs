const ignored = new Set([
  ".generations",
  "publication.lock",
  "repository-index.json",
  "repository-index.json.asc",
  "release-manifest.json",
  "release-manifest.json.asc",
]);

export default async function createRepositoryEntries(directory, directoryEntries, inspect) {
  const entries = [];
  for (const entry of directoryEntries) {
    if (ignored.has(entry.name) || entry.name.startsWith(".")) continue;
    const item = await inspect(entry);
    item.href = `${directory}${encodeURIComponent(entry.name)}${item.type === "directory" ? "/" : ""}`;
    entries.push(item);
  }
  entries.sort(
    (left, right) =>
      Number(right.type === "directory") - Number(left.type === "directory") ||
      left.name.localeCompare(right.name, undefined, { sensitivity: "base" }),
  );
  return entries;
}
